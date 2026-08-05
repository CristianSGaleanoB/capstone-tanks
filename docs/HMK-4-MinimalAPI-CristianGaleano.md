# HMK-4: Implementación de API REST con Minimal APIs

**Estudiante:** Cristian Galeano
**Fecha:** 05-08-2026
**Rama:** `HMK-4/minimal-api-jwt-rooms`
**Proyecto:** `PoC/BattleTanksMinimalAPI`

## 1. Objetivo

Implementar una API REST sobre .NET usando Minimal APIs (`app.MapPost`, `app.MapGet`, sin `[ApiController]`) para un dominio simplificado de Battle Tanks: autenticación con JWT propio y gestión de salas. Este PoC vive separado del backend real del capstone (`BattleTanks-Backend`), que usa Controllers y Keycloak como IAM. Acá el objetivo es otro: entender y demostrar cómo se arma un esquema de autenticación stateless con JWT desde cero, y comparar Minimal APIs contra Controllers con los dos casos reales disponibles.

## 2. Instrucciones de instalación

### Requisitos

- .NET SDK (el proyecto usa el SDK instalado en la máquina, `net9.0` como target framework)
- Docker (para levantar PostgreSQL en contenedor)
- Postman

### Paso a paso

```bash
cd PoC/BattleTanksMinimalAPI

# 1. Restaurar paquetes
dotnet restore

# 2. Levantar PostgreSQL con Docker Compose
docker compose up -d

# 3. Instalar la herramienta de EF Core (si no la tenés)
dotnet tool install --global dotnet-ef

# 4. Aplicar la migración inicial (crea las tablas Players, Rooms, RoomPlayers)
dotnet ef database update

# 5. Correr la API
dotnet run --urls "http://localhost:5080"
```

Con la API corriendo, Swagger queda disponible en `http://localhost:5080/swagger`.

### docker-compose.yml usado

```yaml
services:
  postgres:
    image: postgres:16-alpine
    container_name: battletanks-minimal-poc-db
    environment:
      POSTGRES_DB: battletanks_minimal_poc
      POSTGRES_USER: battletanks
      POSTGRES_PASSWORD: Tanks123!
    ports:
      - "5432:5432"
    volumes:
      - battletanks-minimal-poc-data:/var/lib/postgresql/data

volumes:
  battletanks-minimal-poc-data:
```

Uso un contenedor y una base de datos separados del backend real (`battletanks_minimal_poc` en vez de `battle_tanks`) para no pisar los datos del capstone.

![alt text](images/HMK-4/01-docker-compose-up.png)
![alt text](images/HMK-4/02-dotnet-ef-database-update.png)
![alt text](images/HMK-4/03-dotnet-run.png)

## 3. Estructura modular del proyecto

```
PoC/BattleTanksMinimalAPI/
├── Domain/          Player, Room, RoomPlayer, RoomStatus
├── Data/            AppDbContext + Migrations
├── Auth/            JwtSettings, TokenService
├── Contracts/        DTOs de request/response (AuthContracts, RoomContracts)
├── Endpoints/        AuthEndpoints, RoomEndpoints (Minimal API)
└── Program.cs         Composición: DI, JwtBearer, Swagger, mapeo de endpoints
```

Cada grupo de endpoints es un método de extensión sobre `IEndpointRouteBuilder` (`MapAuthEndpoints`, `MapRoomEndpoints`), invocado desde `Program.cs`. La separación en carpetas no la impone el framework, la mantengo yo para no terminar con todo en un único archivo.

### Minimal APIs acá vs Controllers en el capstone real

El backend real (`BattleTanks-Backend`) usa Controllers con `[ApiController]` y atributos de ruta. Esta API usa `app.MapPost` / `app.MapGet` directamente sobre grupos de rutas. La diferencia no es solo sintáctica, tiene que ver con el tamaño y la forma de cada proyecto:

| Criterio | Minimal API (este PoC) | Controllers (BattleTanks-Backend) |
|---|---|---|
| Superficie de la API | 2 recursos (auth, rooms), pocos endpoints | Múltiples recursos (Player, Room, GameSession, Score), más endpoints y más lógica de negocio por recurso |
| Boilerplate | Mínimo: una función por endpoint, sin clase ni atributos | Requiere una clase por controller, atributos de ruta y de verbo por acción |
| Filtros y model binding complejo | Se resuelve con delegados y DI directa en la firma del endpoint | Los filtros de acción (`ActionFilterAttribute`), binder custom y versionado de API se apoyan en el pipeline de MVC |
| Testabilidad | Los endpoints son funciones, se pueden testear como tal sin levantar el pipeline completo | Los controllers se testean instanciándolos o con `WebApplicationFactory` |
| Curva de crecimiento | Se vuelve difícil de navegar si el número de endpoints crece mucho, porque no hay una clase que agrupe naturalmente el recurso | Escala mejor cuando la cantidad de acciones por recurso crece, porque la clase controller ya agrupa el recurso y sus dependencias |

Para este PoC, con dos recursos y un puñado de endpoints, Minimal API evita la ceremonia de declarar controllers para tan poca superficie. Para el capstone real, con más recursos, más reglas de negocio por acción y necesidad de filtros compartidos (autenticación con Keycloak, validación de modelos, manejo de errores centralizado), Controllers da una estructura que escala mejor a medida que el equipo agrega funcionalidad.

## 4. Modelos de dominio

```csharp
public class Player
{
    public int Id { get; set; }
    public string Username { get; set; }
    public string Email { get; set; }
    public string PasswordHash { get; set; }
    public DateTime CreatedAt { get; set; }
}

public class Room
{
    public int Id { get; set; }
    public string Name { get; set; }
    public int MaxPlayers { get; set; }
    public RoomStatus Status { get; set; }  // Waiting, InProgress, Finished
    public DateTime CreatedAt { get; set; }
}

public class RoomPlayer   // tabla puente Room <-> Player
{
    public int Id { get; set; }
    public int RoomId { get; set; }
    public int PlayerId { get; set; }
    public DateTime JoinedAt { get; set; }
}
```

Es una versión simplificada del dominio real: no incluye `GameSession` ni `Score`, porque el foco de esta tarea es la autenticación y la gestión de salas, no el motor de partidas completo.

El password no se guarda en texto plano. Uso `PasswordHasher<Player>` (de `Microsoft.AspNetCore.Identity`) para generar el hash en el registro y verificarlo en el login, en vez de escribir un algoritmo de hashing propio.

## 5. Justificación de JWT para APIs stateless

Elegí JWT propio (firmado con HMAC-SHA256 vía `Microsoft.AspNetCore.Authentication.JwtBearer`) en vez de reusar Keycloak, que es lo que ya uso en el capstone real. La razón es que acá el punto de la tarea es demostrar el mecanismo interno de un esquema stateless, no integrar un IAM externo.

Un JWT es stateless porque el servidor no guarda ningún estado de sesión: toda la información necesaria para autorizar la request (identidad del jugador, expiración) viaja firmada dentro del propio token. Cualquier instancia del backend puede validar la firma con la misma clave y aceptar o rechazar la request sin consultar una base de datos de sesiones ni un almacén compartido.

Comparado con otros esquemas:

| Esquema | Estado en el servidor | Cómo escala horizontalmente |
|---|---|---|
| Sesión + cookie | El servidor guarda la sesión (memoria o store compartido tipo Redis) | Necesita sticky sessions o un store compartido; sin eso, una segunda instancia no reconoce la sesión creada por la primera |
| Basic Auth | Ninguno, pero las credenciales viajan en cada request | Stateless, pero sin expiración ni claims, y expone usuario/password constantemente |
| API Key | Ninguno del lado de sesión | Stateless, pero pensado para servicio-a-servicio, no para un flujo de login de usuario con expiración |
| JWT | Ninguno: el token es autocontenido y firmado | Stateless real: cualquier instancia valida la firma sin coordinarse con las demás |
| OAuth2/OIDC (Keycloak, capstone real) | El IAM externo mantiene el estado de las sesiones y refresh tokens | Escala bien, pero agrega una dependencia externa y más complejidad de integración |

Para esta API, JWT propio me permite escalar horizontalmente sin sesión compartida y, a la vez, mantener el control completo del ciclo de emisión, firma y expiración del token, que es justamente lo que la tarea pide justificar.

## 6. Endpoints de autenticación (Minimal API)

```csharp
var group = app.MapGroup("/auth").WithTags("Auth");

group.MapPost("/register", async (RegisterRequest request, AppDbContext db, TokenService tokenService) => { ... })
    .Produces<AuthResponse>(StatusCodes.Status201Created)
    .Produces(StatusCodes.Status409Conflict);

group.MapPost("/login", async (LoginRequest request, AppDbContext db, TokenService tokenService) => { ... })
    .Produces<AuthResponse>(StatusCodes.Status200OK)
    .Produces(StatusCodes.Status401Unauthorized);
```

| Endpoint | Verbo | Descripción | Códigos |
|---|---|---|---|
| `/auth/register` | POST | Registra un jugador nuevo, devuelve JWT | 201, 409 (username/email ya usado) |
| `/auth/login` | POST | Autentica y devuelve JWT | 200, 401 (credenciales inválidas) |

## 7. Endpoints de gestión de salas (Minimal API)

Todos los endpoints de `/rooms` requieren token válido (`.RequireAuthorization()` sobre el grupo).

| Endpoint | Verbo | Descripción | Códigos |
|---|---|---|---|
| `/rooms` | GET | Lista todas las salas con ocupación actual | 200, 401 |
| `/rooms/{id}` | GET | Obtiene una sala | 200, 404, 401 |
| `/rooms` | POST | Crea una sala | 201, 401 |
| `/rooms/{id}` | PUT | Actualiza nombre/capacidad | 200, 404, 409 (capacidad menor a jugadores actuales), 401 |
| `/rooms/{id}` | DELETE | Elimina una sala | 204, 404, 401 |
| `/rooms/{id}/join` | POST | Une al jugador autenticado a la sala | 200, 404, 409 (sala llena o jugador ya unido), 401 |

La validación de sala llena compara `RoomPlayers.Count` contra `MaxPlayers` antes de insertar la relación:

```csharp
if (room.RoomPlayers.Count >= room.MaxPlayers)
{
    return Results.Conflict(new { message = "Room is full." });
}
```

Sin token, cualquiera de estos endpoints devuelve 401 antes de ejecutar el handler, porque `RequireAuthorization()` corre en el pipeline de autorización antes de llegar al delegate.

## 8. Diagrama de flujo de estado de una sala

```mermaid
stateDiagram-v2
    [*] --> Waiting: POST /rooms
    Waiting --> Waiting: POST /rooms/{id}/join (cupo disponible)
    Waiting --> InProgress: capacidad completa
    InProgress --> Finished: partida terminada
    Finished --> [*]

    Waiting --> [*]: DELETE /rooms/{id}
```

## 9. Diagrama de comunicación frontend-backend

```mermaid
sequenceDiagram
    participant C as Cliente
    participant A as API (Minimal API)
    participant DB as PostgreSQL

    C->>A: POST /auth/login {username, password}
    A->>DB: SELECT Player WHERE Username = ...
    DB-->>A: Player + PasswordHash
    A->>A: VerifyHashedPassword
    A-->>C: 200 OK {token, expiresAt}

    C->>A: POST /rooms/{id}/join (Authorization: Bearer token)
    A->>A: Validar firma y expiración del JWT
    A->>DB: SELECT Room + RoomPlayers WHERE Id = id
    DB-->>A: Room
    A->>A: room.RoomPlayers.Count >= room.MaxPlayers ?
    alt sala con cupo
        A->>DB: INSERT RoomPlayer
        A-->>C: 200 OK {room actualizada}
    else sala llena
        A-->>C: 409 Conflict
    end
```

## 10. Swagger

Configuré `Swashbuckle.AspNetCore` con el security scheme Bearer para poder autorizar desde la UI con el botón "Authorize" y probar los endpoints protegidos directamente ahí.

![alt text](images/HMK-4/04-swagger-overview.png)
![alt text](images/HMK-4/05-swagger-authorize.png)
![alt text](images/HMK-4/06-swagger-auth-register.png)
![alt text](images/HMK-4/07-swagger-rooms-join-409.png)

## 11. Códigos de estado HTTP en el contexto del juego

| Código | Cuándo aparece en esta API |
|---|---|
| 200 OK | Login exitoso, listar/obtener salas, unirse a una sala con cupo, actualizar sala |
| 201 Created | Registro de jugador, creación de sala |
| 204 No Content | Eliminación de sala |
| 401 Unauthorized | Token ausente, inválido o expirado en cualquier endpoint de `/rooms`; password incorrecto en login |
| 404 Not Found | Operación sobre una sala que no existe |
| 409 Conflict | Username/email duplicado en registro, sala llena, jugador que ya está en la sala, o `MaxPlayers` menor a la cantidad de jugadores actuales en un update |

Separo 401 de 409 a propósito: 401 es "no puedo saber quién sos" (o no demostraste ser quién decís), 409 es "sé quién sos, pero el estado actual del recurso no permite la operación". Para el contexto del juego, mezclar esos dos casos sería confuso para el cliente: un intento de unirse a una sala llena no es un problema de autenticación, es un conflicto de estado del recurso.

## 12. Pruebas con Postman

Colección disponible en `PoC/BattleTanksMinimalAPI/postman/BattleTanks-MinimalAPI.postman_collection.json`, con las variables `baseUrl`, `token` y `roomId` completadas automáticamente por los scripts de test de cada request.

![alt text](images/HMK-4/08-postman-register.png)
![alt text](images/HMK-4/09-postman-login-401.png)
![alt text](images/HMK-4/10-postman-create-room.png)
![alt text](images/HMK-4/11-postman-join-409-full.png)
![alt text](images/HMK-4/12-postman-put-room.png)
![alt text](images/HMK-4/13-postman-delete-room-204.png)
![alt text](images/HMK-4/14-postman-get-deleted-404.png)

### Tiempos de respuesta medidos

Medidos localmente (API y PostgreSQL en Docker, ambos en la misma máquina), luego del primer request de warm-up:

| Endpoint | Verbo | Tiempo |
|---|---|---|
| `/auth/register` | POST | ~139 ms |
| `/auth/login` | POST | ~99 ms |
| `/rooms` | POST | ~12 ms |
| `/rooms` | GET | ~18 ms |
| `/rooms` (sin token) | GET | ~5 ms |

El primer request tras levantar la API tarda notablemente más (del orden de 1.4s) por el JIT warm-up y la primera conexión a PostgreSQL; a partir del segundo request los tiempos bajan al rango de milisegundos de la tabla. El rechazo por 401 es el más rápido de todos porque el pipeline de autorización corta la request antes de tocar la base de datos.

## 13. Cómo los principios REST afectan la escalabilidad

- **Statelessness:** cada request de esta API trae toda la información necesaria para procesarla (el JWT en el header `Authorization`). No hay sesión guardada en el servidor, así que cualquier instancia detrás de un load balancer puede atender cualquier request sin necesidad de sticky sessions ni de compartir estado entre instancias. Esto es lo que permite escalar horizontalmente solo agregando réplicas.
- **Recursos identificados por URI:** `/rooms` y `/rooms/{id}` representan el recurso sala de forma explícita, lo que deja clara la unidad que eventualmente se podría cachear, particionar o mover a un servicio separado si el juego creciera (por ejemplo, separar el servicio de salas del servicio de autenticación).
- **Interfaz uniforme (verbos HTTP):** GET, POST, PUT, DELETE mapean directo a las operaciones sobre el recurso, sin necesidad de una capa de traducción adicional en cada cliente. Esto simplifica agregar un balanceador o un proxy inverso adelante, porque el comportamiento de cada verbo es predecible según el estándar HTTP.
- **Costo de la validación de conflictos:** la validación de "sala llena" (409) requiere leer el estado actual del recurso antes de escribir, lo cual es el punto donde más presión pone la concurrencia a medida que el sistema escala (varios jugadores intentando unirse a la misma sala al mismo tiempo). En este PoC esa validación corre dentro de una única operación de EF Core contra PostgreSQL; en un escenario con más carga, ahí es donde aparecería la necesidad de una transacción explícita o un lock optimista para evitar que dos jugadores ocupen el mismo cupo.

## 14. Referencias

- Documentación oficial de Minimal APIs: https://learn.microsoft.com/aspnet/core/fundamentals/minimal-apis
- Documentación oficial de JWT Bearer en ASP.NET Core: https://learn.microsoft.com/aspnet/core/security/authentication/jwtbearer
- RFC 7519 (JSON Web Token): https://www.rfc-editor.org/rfc/rfc7519
- Documentación de Entity Framework Core con Npgsql: https://www.npgsql.org/efcore
- Documentación de Swashbuckle: https://github.com/domaindrivendev/Swashbuckle.AspNetCore
