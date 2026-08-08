# Lab 05 - ACT 1

**Cristian Galeano**
**08-08-2026**

## 1. El Hub de SignalR ya existía

`BattleTanks-Backend/Hubs/GameHub.cs` viene de LB-1 y se fue extendiendo en labs posteriores, así
que para esta actividad no arranqué de cero: lo que hice fue documentar lo que ya está andando y
sumarle los eventos nuevos que necesitaba la actividad 3 (power-ups).

El Hub mantiene dos diccionarios en memoria (`ConnectionToPlayer`, `ConnectionToRoomId`) para
saber qué jugador y qué sala corresponde a cada conexión de SignalR, y expone estos métodos:

- `JoinGame(playerName, roomId)`: agrega la conexión al grupo `room-{roomId}` (desde LB-4, cada
  sala tiene su propio grupo), le manda al que se conecta un `GameStateSnapshot` con el estado
  completo de la partida, y avisa al resto con `PlayerJoined`.
- `Move(playerName, direction)` y `Shoot(playerName)`: delegan la lógica de movimiento/disparo en
  `GameRoomService` (el motor autoritativo) y transmiten `TankMoved`, `BulletSpawned` y
  `AmmoUpdated` al grupo.
- `SendMessage(playerName, message)`: transmite `PlayerMessage` al grupo, es el chat.
- `LeaveGame` y `OnDisconnectedAsync`: sacan al jugador del grupo y avisan con `PlayerLeft`.

## 2. Registro en Program.cs

```csharp
builder.Services.AddSignalR();
// ...
app.UseCors();
app.MapHub<GameHub>("/gamehub");
```

El CORS está configurado para `http://localhost:4200` (el puerto de `ng serve`) con
`AllowCredentials()`, que es requisito de SignalR para poder negociar la conexión desde el
browser.

## 3. Lo nuevo para esta actividad: eventos de power-ups

Para la actividad 3 necesitaba que el Hub también pueda avisar cuando aparece, se recoge o se
vence un power-up en el mapa. Agregué tres eventos, manteniendo el mismo estilo que ya usaban
`TankMoved`/`BulletSpawned` (argumentos posicionales, no un objeto con nombres):

- `PowerUpSpawned(id, type, x, y)`
- `PowerUpCollected(powerUpId, playerName, type)`
- `PowerUpEffectEnded(playerName, type)`

El `GameStateSnapshot` que se manda al unirse a una sala ahora incluye un tercer valor con los
power-ups activos en ese momento, para que un jugador que entra a mitad de partida los vea en el
mapa igual que ve los tanques y los bloques destruidos.

## 4. Verificación de la conexión

Antes de tocar el frontend, probé el Hub con un cliente de SignalR mínimo desde consola para
confirmar que `JoinGame`, `Move`, `Shoot`, `SendMessage` y los nuevos eventos de power-up
responden como esperaba, sin depender de tener el canvas de Angular andando:

```
GameStateSnapshot [{"tanks":1,"destroyedBlocks":0,"powerUps":[]}]
PlayerJoined [{"playerName":"smoke-tester", "x":1,"y":1, ...}]
PowerUpSpawned ["cd75c5c5-...","HealthRegen",11,6]
TankMoved ["smoke-tester",1,1,"Up",false]
BulletSpawned ["125eb97e-...","smoke-tester",1,1,"Up"]
```

![alt text](image.png)

## Referencias

- [Documentación oficial de SignalR](https://learn.microsoft.com/aspnet/core/signalr/introduction)
- [Grupos en SignalR](https://learn.microsoft.com/aspnet/core/signalr/groups)
- [CORS en ASP.NET Core](https://learn.microsoft.com/aspnet/core/security/cors)

## Conclusión

El Hub de esta actividad no es un ejercicio aislado, es la pieza central que ya venía sosteniendo
el juego en vivo desde varios labs atrás. Lo que aporté acá fue extenderlo sin romper el
contrato que ya usa el frontend: los eventos nuevos siguen la misma convención posicional que los
viejos, así que agregar power-ups no implicó tocar cómo se procesan `TankMoved` o `BulletSpawned`.
