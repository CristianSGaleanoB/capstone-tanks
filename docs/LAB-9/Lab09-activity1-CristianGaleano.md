# LAB-9 - Actividad 1: Profiling de Backend (C# .NET)

**Cristian Galeano**

## Objetivo

Usar herramientas de profiling reales (dotTrace, MiniProfiler, JMeter) para identificar qué funciones consumen más tiempo en el backend de Battle Tanks, optimizar lo que encuentre, y medir el impacto real de esa optimización, no solo en teoría.

## 1. Profiling con dotTrace

Instalé dotTrace (trial de JetBrains) y lo enganché directo al proceso real del backend corriendo (`BattleTanks-Backend.exe`), en modo Timeline, que es el que mejor sirve para código con mucho `async`/`await` como el mío porque muestra los gaps de espera, no solo el tiempo de CPU puro.

Antes de grabar tuve un problema real que vale la pena dejar anotado: la primera vez que enganché dotTrace, el proceso al que se conectó murió en algún momento (lo había reiniciado yo mismo para aplicar un cambio de código), y la grabación quedó apuntando a un PID que ya no existía. No me di cuenta hasta que corrí el test de carga y no pasaba nada en la grabación. Tuve que parar, volver a buscar el proceso en la lista (el PID había cambiado) y arrancar de nuevo. Lo menciono porque es un error fácil de cometer con cualquier profiler que se adjunta a un proceso externo, no es exclusivo de dotTrace.

Con dotTrace grabando correctamente, corrí `Tests/k6/signalr-load-test.js` (el mismo script real de LB-8, 20 jugadores concurrentes moviéndose y disparando durante 3 minutos y medio) para generar actividad real sobre `GameHub.cs` mientras grababa.

### 1.1 Filtrado por SQL Queries

Lo primero que hice fue filtrar la grabación solo por eventos de tipo "SQL Queries", para ver qué tanto tocaba Postgres el tráfico de SignalR:

![dotTrace filtrado por SQL Queries](dottrace-sql-queries.png)

El hallazgo fuerte acá: de todo el tiempo de SQL capturado en la sesión (1.131.578 ms), el 59.1% (668.543 ms) es el `DELETE FROM "GameSessions"` del `EmptyRoomCleanupBackgroundService` (limpieza de salas vacías, un trabajo de fondo que no tiene nada que ver con el movimiento de los jugadores), y un **40.9% (462.581 ms) es solo abrir la conexión a Postgres** (`[Open Connection]`), casi tan caro como la consulta en sí. El resto es un `SELECT` de `RoomController.GetAll` (452ms) que también quedó capturado en la sesión.

Ninguna de las llamadas de `Move` o `JoinGame` del test de SignalR aparece acá. Es la confirmación real, no solo teórica, de que el motor de juego en tiempo real vive completamente en memoria (`GameRoomService`) y no toca la base de datos para nada mientras se juega, solo el trabajo de fondo (limpieza de salas) y las consultas REST tradicionales pasan por Postgres.

### 1.2 Hot Spots sin filtrar (todo el proceso)

Saqué el filtro de SQL para ver los métodos reales de mi propio código con más tiempo consumido:

![dotTrace Hot Spots mostrando GameHub.Move, JoinGame y GameRoomService.TryMoveTank](hotspots-gamehub.png)

Con la vista completa, sí aparecen mis propios métodos:
- `GameHub.Move(String, String)`: 380ms de tiempo propio, 600ms total
- `GameHub.JoinGame`: 303ms propio, 391ms total
- `GameRoomService.TryMoveTank`: 175ms propio, 210ms total
- `GameHub.LeaveGame`: 59ms

Y en el panel de "Thread State" a la izquierda, algo que confirma lo que ya venía viendo desde HMK-8 con Chrome DevTools: **99.8% del tiempo el backend está "Waiting", solo 0.2% "Running"**. No es que el juego esté lento, es que la gran mayoría del tiempo el proceso está esperando I/O (red, conexiones), no saturando CPU. El backend está sano en ese sentido, no hay ningún método propio devorando CPU sin parar.

## 2. Profiling con MiniProfiler (consultas a PostgreSQL)

Agregué MiniProfiler a `Program.cs`, con el paquete `MiniProfiler.EntityFrameworkCore` para que capture además el detalle de cada consulta SQL que ejecuta Entity Framework, no solo el tiempo total del endpoint.

```csharp
builder.Services.AddMiniProfiler(options =>
{
    options.RouteBasePath = "/profiler";
}).AddEntityFramework();
```

Y `app.UseMiniProfiler()` en el pipeline, solo en desarrollo.

Con el backend corriendo, le pegué a `GET /api/room` (el endpoint real que lista las salas) y revisé el perfil capturado:

![MiniProfiler mostrando el desglose de Room/GetAll: 4.18ms total, 52% SQL](miniprofiler-room-getall.png)

El request completo tardó 4.18ms, de los cuales el 52.15% (2.18ms) es SQL: abrir la conexión (0.31ms), la consulta en sí con el JOIN entre `GameSessions` y `RoomPlayers` (1.55ms), y cerrar la conexión (0.32ms). Mismo patrón que encontré después a mayor escala con dotTrace: abrir y cerrar la conexión (0.63ms combinados) le cuesta casi tanto como la consulta misma (1.55ms).

## 3. Optimización de funciones críticas

### 3.1 Reemplazar consultas largas por Redis

Antes de escribir código nuevo, encontré algo real revisando el proyecto: desde LB-7 ya existía una clase `RankingCacheService` completa, con su interfaz `IRankingCacheService` registrada en `Program.cs`, pero **nunca se usaba en ningún lado**. Estaba construida pero no conectada a nada, código muerto.

La conecté de verdad. Agregué `BenchmarkRankingQueryCachedAsync` a `BenchmarkService.cs`, que primero busca el ranking en Redis, y si no está (cache miss), lo trae de Postgres y lo guarda en caché por 5 minutos antes de devolverlo:

```csharp
private async Task<List<RankingEntry>> GetRankingCachedAsync()
{
    var cached = await _rankingCache.GetTopRankingAsync(10);
    if (cached is not null)
    {
        return cached;
    }

    var fresh = await _context.Scores
        .AsNoTracking()
        .OrderByDescending(s => s.Points)
        .Take(10)
        .Select(s => new RankingEntry { PlayerId = s.PlayerId, PlayerName = ..., Points = s.Points })
        .ToListAsync();

    await _rankingCache.CacheRankingAsync(fresh, TimeSpan.FromMinutes(5));
    return fresh;
}
```

Con datos reales sembrados en la tabla, medí ambos caminos:

- Sin caché (directo a Postgres): **1.4ms promedio**
- Con caché (Redis): **0.2ms promedio**

Una mejora real de 7x. Y lo confirmé con MiniProfiler: el perfil del endpoint cacheado no muestra ninguna sección de SQL, la consulta a Postgres directamente no ocurre en un cache hit.

### 3.2 Ajustar SignalR para reducir eventos redundantes

Revisé `GameHub.cs` y `GameLoopBackgroundService.cs` buscando eventos verdaderamente redundantes (el mismo dato mandado más de una vez sin necesidad), no solo "muchos eventos separados", que no es lo mismo que redundante. Lo que encontré ya es una optimización real, aunque no la agregué yo en este lab: el tick fijo de 150ms para mover balas (en vez de mandar una actualización por cada frame de física) y el envío de vida/puntaje/munición como valor absoluto en vez de delta ya reducen bastante el volumen de mensajes sin perder consistencia si se pierde uno.

No encontré un caso real de "el mismo evento mandado dos veces seguidas sin que cambie nada", que sería la definición estricta de redundante. Prefiero documentar esto con honestidad en vez de inventar una optimización sobre un problema que no confirmé que existe.

## 4. Benchmarking con JMeter

Armé un plan de pruebas de JMeter (`Tests/jmeter/auth-load-test.jmx`) simulando 100 usuarios concurrentes autenticándose contra Keycloak (el mismo realm `battle-tanks` real del proyecto, no un mock), con ramp-up de 10 segundos.

![Dashboard de JMeter: APDEX 0.810, 100% PASS, con la tabla de percentiles](jmeter-auth-dashboard.png)

Resultados reales:
- 100 requests, 0% de error
- Promedio: 458.04ms, mínimo: 45ms, máximo: 2672ms
- Mediana: 54ms, pero p90: 1920.70ms, p95: 2426.65ms, p99: 2672.00ms
- Throughput: 10.20 transacciones/segundo
- APDEX: 0.810 (con umbrales de 500ms tolerancia / 1500ms frustración), rango "bueno"

Lo que más me llama la atención es la cola larga: la mediana (54ms) es rapidísima, pero el 10% más lento de las requests se dispara a casi 2.7 segundos. Con 100 logins casi simultáneos contra Keycloak, sospecho que el pool de threads o de conexiones de Keycloak se satura y algunas requests quedan esperando turno, no es un problema de mi backend (que ni siquiera participa en esa validación, la hace Keycloak directamente).

## 5. Análisis de Funciones Críticas

Juntando las tres herramientas, las funciones que más tiempo consumen en el backend son:

| Función | Herramienta | Tiempo | Contexto |
|---------|-------------|--------|----------|
| `[Open Connection]` a Postgres | dotTrace | 462.581ms (40.9% del SQL total) | Overhead de abrir conexión, casi tan caro como la query |
| `DeleteExpiredEmptyRoomsAsync` | dotTrace | 668.543ms (59.1% del SQL total) | Limpieza de salas vacías, trabajo de fondo periódico |
| `GameHub.Move` | dotTrace | 380ms propio / 600ms total | El más pesado de los métodos de juego en tiempo real |
| `GameHub.JoinGame` | dotTrace | 303ms propio / 391ms total | Segundo más pesado |
| Consulta SQL de `Room/GetAll` | MiniProfiler | 1.55ms de 4.18ms totales (37%) | Query con JOIN, rápida en términos absolutos |
| Login contra Keycloak (p95) | JMeter | 2426.65ms | Cuello de botella real bajo 100 usuarios concurrentes |

La conclusión que saco de esta tabla es que ninguna función propia mía está "rota" o mal escrita, el patrón que se repite en las tres herramientas es que **el overhead de abrir conexiones (a Postgres, implícitamente también a Keycloak) pesa proporcionalmente mucho frente al trabajo real de la consulta**, más que cualquier algoritmo ineficiente de mi parte. Es un problema de infraestructura y pooling, no de lógica de negocio.

## Conclusión

Esta actividad me sirvió para pasar de "leer el código y asumir qué es lento" a medirlo de verdad con tres herramientas distintas que se terminaron confirmando entre sí: dotTrace y MiniProfiler coinciden en que abrir la conexión a Postgres cuesta casi tanto como la consulta misma, y JMeter mostró un cuello de botella real de Keycloak bajo carga concurrente que no tiene nada que ver con mi propio código. La optimización que sí apliqué (conectar `RankingCacheService`, que estaba armada desde LB-7 pero nunca se usaba) dio una mejora real y medible de 7x, no una promesa teórica. Lo que dejo pendiente y documentado honestamente es la revisión de "eventos redundantes" en SignalR, porque no encontré un caso real de redundancia que justifique tocar `GameHub.cs` todavía, y prefiero decir eso a inventar un problema para justificar un cambio.

## Referencias

- [MiniProfiler Documentation](https://miniprofiler.com/dotnet/)
- [JetBrains dotTrace: Getting Started](https://www.jetbrains.com/help/profiler/Getting_Started_with_dotTrace_Performance.html)
- [Apache JMeter User Manual](https://jmeter.apache.org/usermanual/index.html)
- [Npgsql Connection Pooling](https://www.npgsql.org/doc/connection-string-parameters.html#pooling)
