# Lab 04 - ACT 3

**Cristian Galeano**
**31-07-2026**

## 1. auth.service.ts

**Archivo:** `BattleTanks-Frontend/src/app/auth.service.ts`

Tiene los dos métodos que pide la guía, `register` y `login`, ambos usando `HttpClient` contra la
API que armé en la Actividad 2. Cuando la respuesta llega bien, el token y el id del jugador se
guardan en `localStorage`, para no perderlos si el usuario recarga la página.

## 2. waiting-room actualizado

**Archivos:** `waiting-room.ts`, `waiting-room.html`

Antes de entrar a la sala de espera de siempre, ahora hay una pantalla de registro/inicio de
sesión, y después una pantalla de salas:

- Al cargar, consulta `GET /api/room` y muestra cada sala con su mapa y cuántos jugadores tiene.
- Un botón "Crear sala" llama a `POST /api/room`.
- Un botón "Unirse y entrar a la partida" por cada sala llama a `PUT /api/room/{id}/join`.

`room.service.ts` agrega automáticamente el header `Authorization: Bearer <token>` en `createRoom`
y `joinRoom`, usando el token que guardó `auth.service.ts` al iniciar sesión. Sin ese header, el
backend responde `401`.

![alt text](image-9.png)

## 3. Cada sala con su propia partida en vivo

Al principio, unirse a una sala por REST solo actualizaba un contador en Postgres, pero el juego
en vivo (SignalR) seguía metiendo a todos en un único grupo fijo. Lo pienso como un edificio con
un solo salón de fiestas: no importaba a cuál "sala" te apuntaras en la lista de invitados, todos
terminaban bailando en el mismo salón.

Para que cada sala tenga su propia partida, cambié `GameHub.cs` para que el grupo de SignalR se
arme dinámicamente a partir del id de la sala (`$"room-{roomId}"`) en vez de usar el string fijo
`"GameRoom"`. `JoinGame` ahora recibe el `roomId` además del nombre del jugador, y guarda en un
diccionario qué grupo le corresponde a cada conexión, para que el resto de los eventos (moverse,
disparar, el chat) se transmitan solo dentro de esa sala.

En el frontend, `waiting-room.ts` guarda a qué sala te uniste y se la pasa a
`gameService.joinGame(name, roomId)` al entrar a la partida en vivo, así que unirse a una sala
ahora te lleva directo a jugar en esa sala específica, no a una partida compartida con todos.

`JoinGame` además devuelve `true` o `false`: si ya hay un jugador con ese nombre dentro de esa
misma sala, la segunda conexión no entra y el frontend muestra el error en pantalla en vez de
generar dos tanques con el mismo nombre.

## 4. Manejo de errores y estados

Cada llamada HTTP tiene su propio manejo de error: si el registro falla porque el usuario ya
existe, o el login falla por credenciales incorrectas, o una sala está llena, el mensaje que
manda el backend (`"Usuario ya existe"`, `"Sala llena"`, etc.) se muestra directo en la pantalla,
en vez de solo fallar en silencio.

![alt text](image-10.png)

## 5. Benchmarking básico

Envolví cada llamada a la API con `performance.now()` antes y después, y guardo los últimos 5
tiempos de respuesta para mostrarlos en pantalla, debajo del listado de salas.

![alt text](image-11.png)

## Referencias

- [Angular: HttpClient](https://angular.dev/guide/http)
- [RxJS: catchError y tap](https://rxjs.dev/guide/operators)
- [MDN: Performance.now()](https://developer.mozilla.org/es/docs/Web/API/Performance/now)
- [SignalR: Groups en ASP.NET Core](https://learn.microsoft.com/aspnet/core/signalr/groups)

## Conclusión 

Con esto, el frontend deja de depender solo de SignalR para todo: la autenticación y las salas
viven en la API REST con Postgres detrás, protegidas con el token en las acciones que lo
requieren, y el juego en vivo ahora sí queda separado por sala real gracias a los grupos
dinámicos de SignalR. El capstone ya soporta varias partidas simultáneas de verdad, no solo
varias filas en una tabla.
