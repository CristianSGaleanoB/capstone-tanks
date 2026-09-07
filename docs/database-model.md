# Modelo de Datos - Battle Tanks

Diagrama de clases de las 4 entidades de `AppDbContext` (`BattleTanks-Backend/Domain/`), con las relaciones e índices reales declarados en `AppDbContext.OnModelCreating`.

```mermaid
classDiagram
    class Player {
        +int Id
        +string KeycloakId
        +string Username
        +string Email
        +int GamesPlayed
        +int Wins
        +int TotalScore
    }

    class GameSession {
        +int Id
        +string MapName
        +GameSessionStatus Status
        +DateTime CreatedAt
        +DateTime? EmptySince
        +const int MaxPlayers = 4
        +List~RoomPlayer~ Players
    }

    class RoomPlayer {
        +int Id
        +int GameSessionId
        +int PlayerId
        +DateTime JoinedAt
    }

    class Score {
        +int Id
        +int PlayerId
        +int Points
        +DateTime RecordedAt
    }

    class GameSessionStatus {
        <<enumeration>>
        Waiting
        InProgress
    }

    Player "1" --> "0..*" RoomPlayer : PlayerId FK
    GameSession "1" --> "0..*" RoomPlayer : GameSessionId FK
    Player "1" --> "0..*" Score : PlayerId FK
    GameSession -- GameSessionStatus
```

## Índices declarados

| Entidad | Índice | Tipo | Motivo |
|---------|--------|------|--------|
| `Player` | `KeycloakId` | Único | Un jugador por identidad de Keycloak |
| `Player` | `Username` | Único | Login por nombre de usuario |
| `GameSession` | `Status` | Parcial (`WHERE Status = 'InProgress'`) | Filtrar salas activas sin escanear las `Waiting` |
| `Score` | `Points` | B-tree descendente | Ranking ordenado por puntos sin ordenar en memoria |
| `Score` | `PlayerId` | Simple | Historial de puntajes por jugador |
| `Score` | `RecordedAt` | Simple | Consultas temporales (ranking por período) |
| `RoomPlayer` | `(GameSessionId, PlayerId)` | Único compuesto | Evita que el mismo jugador quede duplicado en la misma sala |

## Relaciones

- `RoomPlayer` es la tabla puente entre `GameSession` y `Player` (muchos-a-muchos: una sala tiene varios jugadores, un jugador puede pasar por varias salas a lo largo del tiempo, pero solo una activa por vez vía `RoomService.LeaveOtherRoomsAsync`).
- `Score` guarda el historial de puntajes de un jugador, uno por partida jugada, no un total acumulado (el total acumulado vive desnormalizado en `Player.TotalScore` para lectura rápida del perfil).
- `GameSession.MaxPlayers` es una constante de aplicación (4), no una restricción de base de datos; la valida `RoomService.JoinRoomAsync` antes de escribir.
