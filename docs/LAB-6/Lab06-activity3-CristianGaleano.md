# Laboratorio 6 — Actividad 3: historial MQTT con Redis

En esta actividad implementé un historial temporal de eventos MQTT por sala. Cuando un jugador se une, recibe primero el estado autoritativo del juego y luego los últimos eventos archivados, sin modificar el mapa, los tanques ni los power-ups.

## Flujo

1. El juego publica eventos en `tanks/rooms/{roomId}/{category}` con QoS 1.
2. Un suscriptor de archivado independiente valida cada `GameMqttEvent` y lo guarda en Redis.
3. `JoinGame` envía el snapshot normal y después `GameEventHistory` solo al cliente que se unió.
4. Angular hidrata el store de eventos y descarta los `eventId` repetidos que puedan llegar por reentrega QoS 1.

## Decisiones de almacenamiento

| Tema       | Decisión                                                                                                                                         |
| ---------- | ------------------------------------------------------------------------------------------------------------------------------------------------ |
| Redis      | Lo uso para un historial corto, rápido y descartable de actividad en tiempo real.                                                                |
| PostgreSQL | Sigue siendo apropiado para datos durables y consultas relacionales: usuarios, salas y sesiones. No es necesario para esta cola visual temporal. |
| Clave      | `tanks:rooms:{roomId}:events`                                                                                                                    |
| Retención  | La lista conserva los 50 eventos más recientes. Su TTL se renueva a 24 horas en cada inserción.                                                  |
| Contenido  | Guardo el JSON de `GameMqttEvent` tal como fue publicado, con propiedades camelCase.                                                             |

## Restauración y consistencia

El servidor lee Redis después de enviar `GameStateSnapshot` y emite `GameEventHistory` únicamente a `Clients.Caller`. El snapshot de SignalR sigue siendo la fuente de verdad del juego; el historial solo alimenta el panel de eventos MQTT.

La interfaz identifica cada evento por `eventId`. Al hidratar el historial y al recibir un mensaje MQTT en vivo, ignora los identificadores ya presentes. Así, una reentrega QoS 1 o una carrera entre historial y suscripción no crea filas duplicadas ni altera el promedio de latencia. Los eventos recuperados usan latencia `0` porque no representan una entrega en vivo.


## Evidencia

### Suscriptor MQTT y servicio backend

![El backend se conecta al broker MQTT para archivar los eventos de las salas](image-5.png)

### Eventos archivados en Redis

![Redis conserva la lista de eventos MQTT por sala](image-4.png)

### Verificación automatizada

![Pruebas, formato y compilación completados correctamente](image-3.png)

### Historial restaurado al unirse a una sala

![Un jugador nuevo recibe los eventos archivados sin alterar el estado del juego](image-6.png)
