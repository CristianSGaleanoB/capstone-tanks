# Lab 04 - ACT 1

**Cristian Galeano**
**31-07-2026**

## 1. Configuración del proyecto backend

Mi backend (`BattleTanks-Backend`) ya existía desde los labs anteriores con .NET 9 y SignalR. Para
esta actividad lo organicé en 3 carpetas, en vez de meter todo junto:

- **`Domain/`**: las clases de datos puras (`Player`, `GameSession`, `RoomPlayer`, `Score`), sin
  saber nada de bases de datos.
- **`Application/`**: las interfaces (`IPlayerRepository`, `IGameSessionRepository`,
  `ITokenService`) y la lógica de negocio (`AuthService`, `RoomService`) que depende de esas
  interfaces, nunca directamente de Postgres.
- **`Infrastructure/`**: el `AppDbContext` y las clases que sí saben hablar con Postgres.

Pienso esta separación como un enchufe: mi lógica de negocio define el "molde" del enchufe (la
interfaz), y `Infrastructure` es el cable que se conecta a ese molde. Si mañana cambiara Postgres
por otra base de datos, solo cambio el cable, no el resto de la aplicación.

## 2. Modelos de datos

**Carpeta:** `BattleTanks-Backend/Domain/`

Definí los modelos que pide la guía, agregando uno más para que las salas soporten varios
jugadores a la vez:

- `Player`: username, hash de contraseña, email, y estadísticas (partidas jugadas, victorias,
  puntuación total).
- `GameSession`: Id, mapa seleccionado, estado (`Waiting` / `InProgress`), fecha de creación.
- `RoomPlayer`: la relación entre un `GameSession` y los jugadores que están adentro. Sin esta
  tabla no podría saber cuántos jugadores hay en cada sala específica.
- `Score`: jugadorId, puntuación, fecha.

## 3. Conexión a PostgreSQL y contexto de base de datos

**Archivos:** `BattleTanks-Backend/Infrastructure/AppDbContext.cs`,
`BattleTanks-Backend/appsettings.Development.json`

Usé el Postgres que ya estaba definido en el `docker-compose.yml` del proyecto, no tuve que crear
uno nuevo. Agregué la cadena de conexión en `appsettings.Development.json` y registré el
`AppDbContext` (con un `DbSet` por cada modelo) en `Program.cs` usando `AddDbContext` con el
paquete `Npgsql.EntityFrameworkCore.PostgreSQL`.

Con la primera migración (`dotnet ef migrations add InitialCreate` y `dotnet ef database update`)
se crearon las 4 tablas en Postgres:

![Tablas creadas en Postgres](image.png)

## Referencias

- [Entity Framework Core: Getting Started](https://learn.microsoft.com/ef/core/get-started/overview/first-app)
- [Npgsql Entity Framework Core Provider](https://www.npgsql.org/efcore/)
- [Microsoft: Dependency Injection en ASP.NET Core](https://learn.microsoft.com/aspnet/core/fundamentals/dependency-injection)

## Conclusión 

Con el dominio, los puertos y el contexto de base de datos listos, el capstone ya tiene una base
de persistencia real (Postgres) separada de la lógica del juego en vivo (que sigue viviendo en
SignalR). Esta separación es la que voy a reusar en la Actividad 2 para los controladores.
