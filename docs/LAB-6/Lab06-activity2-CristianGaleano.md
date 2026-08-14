# Lab 6 - Activity 2: feed MQTT de eventos confirmados

En esta actividad extendí el feed MQTT de power-ups a un feed general de eventos confirmados por sala. SignalR continúa siendo la fuente de verdad del juego: MQTT solo informa eventos y nunca modifica el mapa, los tanques, el movimiento ni `PowerUpsStore`.
SignalR es el árbitro que actualiza el marcador oficial; MQTT es la pantalla del estadio que repite jugadas ya confirmadas. La pantalla puede llegar tarde o reconectarse, pero no puede cambiar el resultado.

## Flujo de datos

1. `GameRoomService` resuelve la colisión de una bala.
2. `GameLoopBackgroundService` conserva los envíos SignalR existentes.
3. Si el resultado confirmado es `BulletOutcome.HitTank` con objetivo y salud disponibles, encola un evento MQTT no bloqueante.
4. El único `MqttGameEventPublisher` publica con QoS 1.
5. Angular se suscribe una vez al comodín de la sala, valida el tópico y muestra el evento en un store exclusivo del feed.

```text
GameRoomService -> GameLoopBackgroundService -> SignalR -> stores autoritativos
                              |
                              +-> cola MQTT -> broker -> feed informativo Angular
```

## Jerarquía de tópicos

| Tópico | Eventos |
| --- | --- |
| `tanks/rooms/{roomId}/power-ups` | `power-up.spawned`, `power-up.collected`, `power-up.effect-ended` |
| `tanks/rooms/{roomId}/collisions` | `tank.hit`, `tank.destroyed` |
| `tanks/rooms/{roomId}/+` | Suscripción única del cliente para ambos tipos |

Cada sobre incluye `eventId`, `eventType`, `roomId` y `occurredAt`. Las colisiones agregan atacante, jugador impactado, coordenadas, salud restante y si el tanque fue destruido.

## QoS y decisión de transporte

Uso QoS 1 para power-ups, colisiones y destrucciones: prioriza recibir el aviso frente a evitar duplicados. Por eso el feed se considera informativo; no aplica cambios de estado. SignalR se conserva para el estado autoritativo y la interacción de baja latencia de la partida.

No estoy usando `match.finished` ni ganador. Porque el modelo actual no define reglas de finalización, ganador o reinicio de partida; inventarlas convertiría este feed en una fuente de reglas inexistentes.

## Verificación

![alt text](image-2.png)
