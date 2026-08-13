# Laboratorio 06 — Actividad 1: MQTT para eventos confirmados de power-ups

## Objetivo

En esta actividad integré MQTT al capstone Battle Tanks para observar eventos confirmados del ciclo de vida de los power-ups: aparición, recolección y finalización de efecto. No reemplacé SignalR. La idea es que ambos protocolos tengan responsabilidades claras y que el juego no tenga dos fuentes de verdad.

## Decisión de arquitectura

Pienso en SignalR como el árbitro que mantiene el partido en orden: actualiza el mapa, los tanques y los power-ups que realmente existen. MQTT funciona como el sistema de anuncios del estadio: comunica que un hecho ya ocurrió para que otros consumidores puedan observarlo, medirlo o guardarlo sin intervenir en el juego.

```text
Jugador realiza una acción
        ↓
El backend valida y cambia el estado real del juego
        ├── SignalR actualiza el mapa y PowerUpsStore
        └── MQTT publica el evento confirmado
                  ↓
            Feed MQTT de Angular y futuros consumidores
```

Por eso Angular no crea, elimina ni modifica power-ups desde MQTT. El `PowerUpsStore` continúa recibiendo únicamente los eventos SignalR existentes. MQTT alimenta un store separado que conserva los últimos 50 eventos y calcula cuánto tardó cada mensaje en llegar al navegador.

## Infraestructura y topics

Agregué Mosquitto al `docker-compose.yml` principal, dentro de la red `battle_net`. El backend se conecta al puerto MQTT TCP `1883`; Angular usa MQTT sobre WebSocket en el puerto `9001`, porque un navegador no abre conexiones MQTT TCP directamente.

Uso un topic jerárquico por sala:

```text
tanks/rooms/{roomId}/power-ups
```

Este formato evita que un jugador de la sala 4 reciba eventos de la sala 7. Cada mensaje contiene `eventId`, `eventType`, `roomId`, `occurredAt`, tipo de power-up, jugador y posición cuando corresponde. Elegí QoS 1: el broker intenta entregar el evento al menos una vez. Como un mensaje podría duplicarse, `eventId` permite identificarlo sin convertir MQTT en la fuente de estado del mapa.

## Implementación en el backend

El `GameRoomService` sigue siendo quien decide si un power-up aparece, se recoge o expira. Después de que el loop del juego obtiene un resultado válido, `GameLoopBackgroundService` mantiene su emisión SignalR y coloca un evento MQTT en una cola acotada. Un servicio de fondo publica esa cola usando MQTTnet.

La cola es importante: publicar a un broker es una operación de red y no quiero que una desconexión de Mosquitto frene el juego. Si el broker falla, el backend registra el error y SignalR continúa actualizando a los jugadores normalmente. En desarrollo el broker permite conexiones sin autenticación; en producción se necesitarían credenciales, TLS y autorización por topic.

## Implementación en Angular

`MqttPowerUpFeedService` se conecta a Mosquitto con `mqtt.js` y se suscribe solo al topic de la sala activa. Cuando el jugador cambia o abandona una sala, el servicio elimina la suscripción anterior para evitar mezclar eventos. Los mensajes recibidos van a `MqttPowerUpEventsStore`, separado del store de power-ups del mapa.

En la pantalla de juego añadí una sección pequeña llamada **Power-up event feed (MQTT)**. Allí puedo ver el tipo de evento, el tipo de power-up y la latencia aproximada de entrega. También aparece el estado de conexión MQTT en la barra superior. Esta vista no modifica el gameplay: sirve para evidenciar la comunicación publish/subscribe y para comparar la entrega de MQTT con los eventos SignalR.

## Cómo ejecutar y comprobar el flujo

```bash
# Desde la raíz del repositorio
docker compose up -d mosquitto

# Terminal 1
cd BattleTanks-Backend
dotnet run

# Terminal 2
cd BattleTanks-Frontend
pnpm install
pnpm start
```

Después abro el juego, ingreso a una sala y espero o recojo un power-up. Debo comprobar tres cosas:

1. El power-up aparece o desaparece correctamente en el canvas. Eso demuestra que SignalR sigue sincronizando el estado jugable.
2. El feed MQTT muestra `power-up.spawned`, `power-up.collected` o `power-up.effect-ended`. Eso demuestra que Mosquitto recibió y distribuyó un evento confirmado.
3. La barra superior muestra MQTT conectado y una latencia. Esa es la medición base para compararla con SignalR en las siguientes actividades.

![alt text](image.png)

![alt text](image-1.png)

## Comparación inicial: SignalR vs MQTT

| Aspecto | SignalR | MQTT |
|---|---|---|
| Responsabilidad en Battle Tanks | Estado vivo y jugable de la sala | Feed de eventos confirmados y desacoplados |
| Destinatarios | Jugadores conectados al grupo de la sala | Cualquier consumidor suscrito al topic de la sala |
| Ejemplo | El power-up aparece o desaparece del mapa | “El jugador recogió invulnerabilidad” |
| Riesgo si llega tarde | Puede afectar el estado del juego | No altera el mapa; solo retrasa la observación |


## Conclusión

Con esta actividad entendí que MQTT no reemplaza automáticamente a SignalR. SignalR ya es la opción adecuada para sincronizar el juego en tiempo real, porque trabaja con los grupos de cada sala y actualiza los stores que dibujan el mapa. MQTT aporta valor cuando necesito publicar un hecho sin acoplar al backend con todos los consumidores futuros.

Más adelante puedo conectar este feed con Redis para conservar los últimos eventos por sala, con analítica para contar power-ups o con un sistema de logros. El backend publicaría una vez y esos nuevos componentes podrían suscribirse sin modificar el loop del juego ni el flujo principal de SignalR.

## Referencias

- [MQTTnet documentation](https://github.com/dotnet/MQTTnet)
- [Eclipse Mosquitto documentation](https://mosquitto.org/documentation/)
- [MQTT Essentials: QoS](https://www.hivemq.com/blog/mqtt-essentials-part-6-mqtt-quality-of-service-levels/)
- [ASP.NET Core SignalR documentation](https://learn.microsoft.com/aspnet/core/signalr/introduction)
