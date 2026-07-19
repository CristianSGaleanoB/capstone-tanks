## Actividad 1
_Hecho por Cristian Galeano_

### 1. Verificación de la versión de Angular

El proyecto BattleTanks-Frontend se creó con Angular CLI. Para confirmar la versión:

```bash
ng version
```

![alt text](images/image.png)


### 2. Dependencias instaladas

El frontend usa SignalR para la comunicación en tiempo real (no el `WebSocketSubject` de RxJS directamente, porque SignalR abstrae el transporte, maneja reconexión automática y ofrece un API más limpia para invocar métodos del lado del servidor).

```bash
npm install @microsoft/signalr @ngrx/store @ngrx/signals
```

- `@microsoft/signalr`: cliente de SignalR para la comunicación bidireccional.
- `@ngrx/store`: manejo de estado con NgRx (reemplazado en la Actividad 3 por SignalStore).
- `@ngrx/signals`: SignalStore para el estado reactivo de jugadores.

También se instaló `@ngrx/signals` en el PoC para experimentar con SignalStore antes de migrarlo al proyecto principal.

![alt text](images/image-1.png)


### 3. Configuración del backend (SignalR Hub)

El backend es una API ASP.NET Core 9 con SignalR. El hub `GameHub.cs` expone tres métodos:

- `JoinGame(playerName)`: agrega al jugador al grupo `GameRoom` y notifica a todos.
- `Move(playerName, direction)`: transmite el movimiento a todos los conectados.
- `Shoot(playerName)`: notifica el disparo.

El CORS está configurado para permitir conexiones desde `http://localhost:4200` con credenciales, requisito necesario para que SignalR funcione desde el navegador.

```csharp
// Program.cs
builder.Services.AddCors(options =>
{
    options.AddDefaultPolicy(policy =>
    {
        policy.WithOrigins("http://localhost:4200")
              .AllowAnyHeader()
              .AllowAnyMethod()
              .AllowCredentials();
    });
});
```
![alt text](image-2.png)

### 4. Servicio de conexión WebSocket (game.service.ts)

El servicio `GameService` encapsula toda la lógica de conexión SignalR. Se implementó con los siguientes métodos:

| Método | Descripción |
|---|---|
| `startConnection()` | Inicia la conexión con el hub y devuelve una Promise. |
| `joinGame(playerName)` | Envía el evento `JoinGame` al servidor. |
| `sendMove(playerName, direction)` | Envía el movimiento del jugador. |
| `sendShoot(playerName)` | Envía el disparo. |
| `onPlayerJoined(callback)` | Escucha el evento `PlayerJoined`. |
| `onPlayerMoved(callback)` | Escucha el evento `PlayerMoved`. |
| `onPlayerShot(callback)` | Escucha el evento `PlayerShot`. |

El patrón usado es `.off()` antes de cada `.on()` para evitar acumulación de listeners en recargas en caliente (hot reload).

```typescript
startConnection(): Promise<void> {
    this.hubConnection = new HubConnectionBuilder()
        .withUrl(HUB_URL)
        .withAutomaticReconnect()
        .build();

    return this.hubConnection.start()
        .then(() => console.log("Hub connected"));
}
```

![alt text](images/image-3.png)


### 5. Inicialización de la conexión en AppComponent


```typescript
ngOnInit(): void {
    this.gameService.startConnection()
        .then(() => {
            this.gameService.onPlayerJoined((playerName: string) => {
                this.store.dispatch(addPlayer({ playerName }));
            });

            this.gameService.onPlayerMoved((playerName, direction) => {
                this.store.dispatch(movePlayer({ playerName, direction }));
            });

            this.gameService.joinGame("TestPlayer");
        });
}
```

El servidor usa `Clients.Group` en lugar de `Clients.OthersInGroup`, lo que significa que el emisor también recibe su propio evento. Esto es necesario para que el jugador vea su propio tanque moverse en pantalla.

![alt text](images/image-4.png)


### 6. Componente Waiting Room

El componente `waiting-room` muestra la lista de jugadores conectados y permite unirse a la sala.

**Funcionalidades implementadas:**
- Input para ingresar el nombre del jugador
- Botón "Join" que invoca `JoinGame` en el hub
- Lista reactiva de jugadores obtenida del store
- Indicador visual de jugadores conectados

El template usa `@for` para renderizar la lista de jugadores y reactividad basada en signals/observables según el store activo.

![alt text](images/image-5.png)

---

### 7. Componente Game Canvas

El componente `game-canvas` utiliza un elemento HTML5 `<canvas>` para dibujar el escenario del juego y los tanques.

**Detalles de implementación:**
- Lienzo de 800x600 píxeles representando el campo de batalla
- Fondo verde simulando terreno
- Cada jugador se dibuja como un rectángulo naranja con un cañón (línea)
- El movimiento se controla con las teclas WASD o flechas del teclado
- Los eventos de teclado se capturan con `@HostListener('document:keydown')`
- Al presionar una tecla, se envía `sendMove` con la dirección correspondiente

```typescript
readonly directionKey: Record<string, string> = {
    'ArrowUp': 'up',
    'ArrowDown': 'down',
    'ArrowLeft': 'left',
    'ArrowRight': 'right',
    'w': 'up',
    's': 'down',
    'a': 'left',
    'd': 'right'
};

@HostListener('document:keydown', ['$event'])
handleKeyDown(event: KeyboardEvent): void {
    const direction = this.directionKey[event.key];
    if (direction) {
        this.gameService.sendMove("TestPlayer", direction);
    }
}
```

![alt text](images/image-7.png)



### 8. Chat en tiempo real

El chat se integró dentro del componente `waiting-room` usando los mismos eventos de SignalR.

**Flujo del chat:**
1. El usuario escribe un mensaje y presiona Enter o hace clic en "Enviar"
2. El frontend invoca `SendMessage(playerName, message)` en el hub
3. El servidor recibe el mensaje y lo retransmite a todos los clientes en el grupo
4. Cada cliente recibe el evento `MessageReceived` con el nombre del emisor y el mensaje
5. El mensaje se agrega a la lista local y se muestra en el chat

Para mantener la experiencia fluida, el chat desplaza el scroll automáticamente hacia abajo cuando llegan nuevos mensajes. No se persisten los mensajes en el servidor  al recargar la página, el historial se pierde.

![alt text](images/image-6.png)



### Comandos útiles para ejecutar el proyecto

```bash
# Iniciar el backend (desde BattleTanks-Backend)
dotnet run

# Iniciar el frontend (desde BattleTanks-Frontend)
ng serve

# Ejecutar pruebas unitarias del store
npx vitest run
```



### Estructura final del proyecto (frontend)

```
BattleTanks-Frontend/src/app/
├── store/
│   ├── game.actions.ts
│   ├── game.reducer.ts
│   ├── game.reducer.spec.ts
│   └── game.selector.ts
├── tank/
│   ├── tank.ts
│   ├── tank.html
│   └── tank.scss
├── waiting-room/
│   ├── waiting-room.ts
│   ├── waiting-room.html
│   └── waiting-room.scss
├── game-canvas/
│   ├── game-canvas.ts
│   ├── game-canvas.html
│   └── game-canvas.scss
├── app.ts
├── app.html
├── app.config.ts
├── app.routes.ts
├── config.ts
└── game.service.ts
```



### Referencias

- SignalR documentation for ASP.NET Core  Microsoft Learn. https://learn.microsoft.com/en-us/aspnet/core/signalr/introduction
- @microsoft/signalr npm package. https://www.npmjs.com/package/@microsoft/signalr
- Angular standalone components guide. https://angular.dev/guide/standalone-components
- HTML5 Canvas API  MDN Web Docs. https://developer.mozilla.org/en-US/docs/Web/API/Canvas_API
- NgRx SignalStore official documentation. https://ngrx.io/guide/signals/signal-store



### Conclusiones

La configuración del proyecto Angular con WebSockets quedó completa y funcional. El servicio `GameService` encapsula toda la lógica de conexión SignalR de forma reutilizable. El componente `game-canvas` demuestra que el motor de renderizado básico funciona correctamente con el input del teclado. La integración con el backend es sólida  los eventos de movimiento, conexión y disparo fluyen correctamente entre clientes a través del hub.

Para la siguiente fase (Actividad 3) se migrará el estado de NgRx reducer a SignalStore, aprovechando la experiencia ganada en el PoC de esta semana.
