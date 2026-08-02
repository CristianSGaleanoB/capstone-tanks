# Lab 04 - ACT 2

**Cristian Galeano**
**31-07-2026**

## 1. AuthController

**Archivo:** `BattleTanks-Backend/Controllers/AuthController.cs`

Tiene los dos métodos que pide la guía:

- `POST /api/auth/register`: recibe username, password y email. La contraseña nunca se guarda tal
  cual, se hashea con `BCrypt` antes de guardarla. Si el username ya existe, responde `409
  Conflict` en vez de guardar un duplicado.
- `POST /api/auth/login`: busca el jugador y verifica la contraseña contra el hash guardado. Si
  las credenciales no coinciden, responde `401 Unauthorized`.

Para la autenticación usé un token simple (no JWT): un texto firmado con `HMACSHA256` que incluye
el id del jugador, el username y una fecha de expiración. Lo pienso como un boleto de feria: no es
un documento de identidad completo, pero trae una firma que demuestra que lo emitió el sistema y
no lo inventó cualquiera.

## 2. RoomController

**Archivo:** `BattleTanks-Backend/Controllers/RoomController.cs`

- `GET /api/room`: lista todas las salas con su cantidad de jugadores actual. No requiere sesión,
  cualquiera puede ver qué salas existen.
- `POST /api/room`: crea una sala nueva. Requiere estar logueado.
- `PUT /api/room/{id}/join`: une un jugador a una sala específica. Requiere estar logueado. Valida
  dos casos: si la sala no existe responde `404 Not Found`, y si ya tiene 4 jugadores responde
  `409 Conflict` en vez de dejar entrar a un quinto.

Cada sala es una fila real en la tabla `GameSessions`, así que pueden existir varias salas al
mismo tiempo, cada una con su propio cupo de 4 jugadores. Cuando una sala llega a los 4 jugadores,
su estado pasa de `Waiting` a `InProgress` automáticamente.

Para crear una sala o unirse, hay que mandar el token que devuelve el login en el header
`Authorization: Bearer <token>`. Si no viene el token, o viene uno inválido, el endpoint responde
`401 Unauthorized`. Además, en "unirse a una sala" ya no se manda el `playerId` en el body: el
jugador se identifica por el token, no por un número que el propio cliente podría inventar.

## 3. Pruebas con Postman

Probé los 7 casos que cubren tanto el camino feliz como los errores:

| Endpoint | Caso | HTTP esperado |
|---|---|---|
| `POST /api/auth/register` | Usuario nuevo | 201 |
| `POST /api/auth/register` | Usuario que ya existe | 409 |
| `POST /api/auth/login` | Credenciales correctas | 200 |
| `POST /api/auth/login` | Credenciales incorrectas | 401 |
| `POST /api/room` | Crear sala (con token) | 201 |
| `POST /api/room` | Crear sala sin token | 401 |
| `PUT /api/room/{id}/join` | Sala con cupo (con token) | 200 |
| `PUT /api/room/{id}/join` | Sala llena (5to jugador) | 409 |
| `PUT /api/room/{id}/join` | Sala inexistente | 404 |

### Register

![alt text](image-2.png)

![alt text](image-3.png)


### Login

![alt text](image-5.png)

![alt text](image-4.png)


### Create Room

![alt text](image-7.png)

![alt text](image-6.png)

### Join Room

![alt text](image-8.png)

## 4. Documentación con Swagger

Agregué `Swashbuckle.AspNetCore` y habilité `UseSwagger`/`UseSwaggerUI` en `Program.cs` para el
entorno de desarrollo. Los dos controladores aparecen documentados automáticamente en
`/swagger`, con sus métodos, parámetros y las respuestas posibles.

![alt text](image-1.png)

## Referencias

- [Microsoft: Tutorial de Web API con ASP.NET Core](https://learn.microsoft.com/aspnet/core/tutorials/first-web-api)
- [BCrypt.Net-Next (NuGet)](https://www.nuget.org/packages/BCrypt.Net-Next)
- [Swashbuckle / Swagger para ASP.NET Core](https://learn.microsoft.com/aspnet/core/tutorials/web-api-help-pages-using-swagger)
- [MDN: Códigos de estado HTTP](https://developer.mozilla.org/es/docs/Web/HTTP/Status)

## Conclusión

Con estos dos controladores, el capstone pasa de tener solo comunicación en tiempo real (SignalR)
a tener también una API REST real, con autenticación y gestión de salas persistidas en Postgres.
Esto es lo que la Actividad 3 conecta con el frontend.
