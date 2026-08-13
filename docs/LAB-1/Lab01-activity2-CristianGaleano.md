# Lab 01 - Actividad 2: Investigación de Tecnologías

**Cristian Galeano**  
**11-07-2026**

## 1. Angular 19+ ¿Qué ventajas ofrece frente a versiones anteriores?

Angular 19 introduce varias mejoras que impactan directamente en el rendimiento. Una de las más importantes es que ahora usa **esbuild** como bundler en vez de webpack. esbuild está escrito en Go y es mucho más rápido compilando el código. Cuando estás desarrollando y haces un cambio, el tiempo que pasa entre guardar el archivo y ver el resultado en el navegador es mucho más corto. Para un proyecto donde vas a estar probando constantemente eventos de movimiento y disparos, eso se nota mucho. Otra mejora significativa es la **detección de cambios sin Zone.js** (zoneless). Anteriormente Angular usaba una librería llamada Zone.js que interceptaba todas las operaciones asíncronas para determinar cuándo actualizar la vista. Esto funcionaba, pero consumía recursos aunque la interfaz no hubiera cambiado realmente. Angular 19 permite trabajar sin Zone.js, lo que significa que la detección de cambios es más eficiente porque solo actualiza los componentes que realmente se modificaron. En un juego donde los tanques se mueven constantemente y se tiene que actualizar posiciones varias veces por segundo, cualquier mejora en eficiencia se traduce en una experiencia más fluida para el jugador.

También está el **incremental hydration** para aplicaciones con renderizado del lado del servidor. Básicamente permite que distintas partes de una página se vuelvan interactivas en momentos diferentes, según lo que el usuario necesite. Por ejemplo, en un dashboard del juego el chat podría activarse antes que el minimapa, porque el chat es más inmediato. Esto hace que la aplicación se sienta más rápida aunque el contenido pesado todavía esté cargando. Para el CAPSTONE Battle Tanks, si implementamos SSR más adelante, esta característica ayuda a que los jugadores empiecen a interactuar más rápido.

## 2. SignalR ¿Por qué usarlo en vez de WebSocket puro?

Cuando investigué esto, me imaginé que WebSocket sería la opción más directa porque es el protocolo estándar para comunicación bidireccional. Y sí, WebSocket te da un canal abierto entre el cliente y el servidor donde ambos pueden mandarse mensajes en cualquier momento. Pero hay un montón de cosas que WebSocket no resuelve por sí solo. Si se usara WebSocket puro para el juego, se tendría que escribir toda la lógica de **reconexión automática**. En un juego de tanques multiplayer, un jugador puede perder conexión por un par de segundos (se le cayó el WiFi, cambió de red, etc.). Con WebSocket puro, la conexión se rompe y tienes que programar todo un sistema para que se reconecte y retome el estado anterior. SignalR ya hace eso automáticamente. Si la conexión se cae, SignalR intenta reconectarse con una política de reintentos que puedes configurar. El jugador ni se entera de que hubo un problema.

Otra cosa clave son los **grupos**. En Battle Tanks, cuando un jugador se mueve o dispara, no todos los jugadores del mundo necesitan saberlo, solo los que están en la misma partida. SignalR permite agrupar conexiones por sala. Cuando un jugador hace un movimiento, el servidor reenvía el mensaje solo al grupo de esa sala. Con WebSocket puro se tendría que implementar todo ese sistema de suscripción y broadcasting desde cero. SignalR también maneja **negociación de transporte**. Si por alguna razón el navegador del jugador no soporta WebSocket (algo raro hoy en día, pero puede pasar en redes corporativas o con proxys restrictivos), SignalR automáticamente cambia a Server-Sent Events o Long Polling sin que se tenga que cambiar ni una línea de código. El juego sigue funcionando. Para un proyecto como este, donde el backend será en .NET, SignalR es prácticamente la opción natural. Viene incluido en el framework, tiene clientes oficiales para Angular, y la integración es muy directa.



## 3. PostgreSQL  Características que lo hacen adecuado para esta aplicación

PostgreSQL no es solo "una base de datos más". Tiene características específicas que lo hacen muy útil para un juego multiplayer como Battle Tanks. La primera que me llamó la atención fue el soporte de **JSONB**. JSONB permite guardar datos en formato JSON pero en binario, lo que hace que las consultas sean mucho más rápidas que con JSON de texto plano. En el juego, cada partida tiene un estado: posiciones de los tanques, direcciones, puntajes, quién disparó, qué colisiones hubo. Eso es información que cambia constantemente y que no siempre justifica crear tablas separadas para cada cosa. Con JSONB, puedes guardar todo el estado de una partida como un solo campo dentro de la tabla de juegos, y aun así podes hacer consultas sobre campos específicos. Por ejemplo, "buscame todas las partidas donde el jugador X haya tenido más de 10 kills". Eso esta muy bien además que es muy flexible.

Otra cosa vital son las **transacciones ACID**. PostgreSQL garantiza que si dos jugadores realizan acciones al mismo tiempo (por ejemplo, dos jugadores disparan al mismo tanque), la base de datos no va a quedar en un estado inconsistente. En un juego donde cada milisegundo cuenta y las acciones son concurrentes, no puedes permitirte que se guarden datos corruptos o que un registro se sobrescriba sin control. PostgreSQL maneja eso a nivel de base de datos. También tiene **índices avanzados** como GiST, GIN y BRIN. Estos permiten hacer búsquedas muy rápidas sobre campos específicos, incluso dentro de datos JSONB. Si quieres buscar rápidamente "jugadores que estén en el rango de nivel 5 a 10 y hayan jugado en las últimas 24 horas", los índices de PostgreSQL hacen que esa consulta sea eficiente aunque tengas millones de registros.

PostgreSQL se complementa bien con Redis en esta arquitectura. PostgreSQL guarda lo persistente (usuarios, historial de partidas, configuraciones), mientras que Redis maneja lo que necesita ser rápido y temporal (sesiones activas, colas de matchmaking, estado en vivo).


## 4. Redis ¿Cómo contribuye al escalado horizontal y manejo de estado?

Redis es una de esas herramientas que cuando las entiendes te cambian la forma de pensar la arquitectura de un sistema. Básicamente es una base de datos en memoria, lo que significa que las lecturas y escrituras son increíblemente rápidas, del orden de microsegundos. Para un juego multiplayer, donde tienes que actualizar la posición de los tanques varias veces por segundo y compartir ese estado entre todos los jugadores, Redis es ideal.

El primer uso directo en Battle Tanks sería el **almacenamiento de sesiones de juego**. Cuando un jugador se conecta a una partida, su estado (posición, salud, puntaje) se guarda en Redis. Como Redis está en memoria, leer y escribir ese estado es casi instantáneo. Si el jugador se mueve, su nueva posición se actualiza en Redis y todos los servidores que están atendiendo esa partida pueden ver el cambio al instante. Acá es donde entra el **escalado horizontal**. Si el juego tiene éxito y pasa de tener un servidor a tener tres o cuatro manejando partidas, necesitas que todas las sesiones de juego estén disponibles para cualquier servidor. Si cada servidor guardara las sesiones en su propia memoria local, un jugador conectado al Servidor A no podría ser atendido por el Servidor B si el A falla. Redis centraliza ese estado. Todos los servidores se conectan a Redis y leen/escriben desde ahí. Esto hace que los servidores sean **stateless**, lo que permite agregar o quitar servidores sin problemas.

Redis también tiene un sistema de **Pub/Sub** que permite comunicación entre servidores. Si se tiene varios servidores de juego y se quiere que todos sepan cuando un jugador se conecta o desconecta, Redis Pub/Sub puede manejar eso. Un servidor publica "jugador X se conectó" y todos los demás reciben el mensaje. Para el **matchmaking**, Redis es perfecto porque se puede usar listas o sorted sets para manejar la cola de jugadores que esperan partida. Cuando un jugador entra a la cola, se agrega a una lista en Redis. Un worker (o el mismo servidor) revisa esa lista periódicamente y arma partidas cuando hay suficientes jugadores; todo esto en un corto tiempo. La diferencia clave con PostgreSQL es que Redis no está diseñado para almacenamiento duradero. Redis es para datos temporales y rápidos. Si el servidor de Redis se reinicia, los datos en memoria se pierden (aunque se puede configurar persistencia en disco, pero tiene un costo de rendimiento). Por eso en la arquitectura del proyecto, PostgreSQL es la base de datos principal y Redis es la capa de caché y estado transitorio.

## 5. MQTT ¿Cuál es su papel en sistemas distribuidos y cómo podría aplicarse?

MQTT (Message Queuing Telemetry Transport) es un protocolo de mensajería que nació en el mundo de IoT, pero sus características lo hacen interesante también para juegos multiplayer. La idea central es simple: los clientes se suscriben a **topics** (canales de mensajes) y reciben solo los mensajes que se publican en esos topics. No hay conexión directa entre clientes, todo pasa por un broker central. Lo que hace especial a MQTT es su eficiencia. Los mensajes tienen un header de solo **2 bytes**, comparado con HTTP que puede tener headers de cientos de bytes. Para un entorno como IoT, donde los dispositivos tienen poca batería y ancho de banda limitado, eso es clave. Pero también sirve para juegos porque reduce el overhead de red.

En un proyecto como Battle Tanks, MQTT podría usarse como **canal de comunicación entre servicios** del backend. Imaginate que tienes varios servicios: uno que maneja el matchmaking, otro que maneja las partidas en vivo, otro que guarda estadísticas. En vez de que cada servicio tenga que saber dónde están los otros, todos se conectan a un broker MQTT. El servicio de partidas publica "partida terminada, ganador: jugador X" en el topic `juego/partidas/finalizadas`, y el servicio de estadísticas que está suscrito a ese topic recibe el mensaje y guarda la información.

Los topics en MQTT son jerárquicos. Por ejemplo, se puede tener:
- `juego/sala/123/movimientos` — movimientos de los jugadores en la sala 123
- `juego/sala/123/disparos` — disparos en esa sala
- `juego/sala/123/estado` — cambios de estado general

Cada jugador se suscribe solo al topic de su sala, y no recibe mensajes de otras salas. Esto reduce tráfico innecesario.

Ahora es valido pregunta sí ¿MQTT reemplazaría a SignalR en este proyecto? 

No necesariamente. SignalR es más adecuado para la comunicación directa entre el frontend (Angular) y el backend, porque tiene integración nativa con .NET y maneja reconexiones, grupos y transporte. MQTT podría ser una capa adicional **entre servicios del backend** para desacoplar componentes. Por ejemplo, si después quisieras agregar un servicio de logs en tiempo real o un sistema de análisis de partidas, MQTT sería ideal para que esos servicios escuchen lo que pasa sin interferir con el juego principal. En mi investigación vi empresas de gaming que usan MQTT para comunicación en tiempo real en juegos multijugador masivos, sobre todo cuando necesitan manejar millones de conexiones simultáneas. Para este proyecto, no es una tecnología obligatoria, pero entender cómo funciona ayuda a pensar la arquitectura de una manera más modular.


## Referencias

1. Angular Dev Blog. *What's new in Angular 19*. https://blog.angular.dev
2. Angular Documentation. *Incremental Hydration*. https://angular.dev/guide/hydration
3. Microsoft Learn. *Introduction to SignalR*. https://learn.microsoft.com/aspnet/core/signalr/introduction
4. Ably. *SignalR vs WebSocket: Key differences*. https://ably.com/topic/signalr-vs-websocket
5. PostgreSQL Documentation. *JSON Types*. https://www.postgresql.org/docs/17/datatype-json.html
6. PostgreSQL Documentation. *Indexes*. https://www.postgresql.org/docs/current/indexes.html
7. Redis Documentation. *Redis Cluster: Horizontal scaling*. https://redis.io/docs/latest/operate/oss_and_stack/management/scaling/
8. Redis Blog. *Building a real-time multiplayer game using Redis*. https://redis.io/blog/how-to-build-a-real-time-geo-distributed-multiplayer-top-down-arcade-shooting-game-using-redis
9. OneUptime Blog. *How to Implement Game State Management with Redis*. https://oneuptime.com/blog/post/2026-01-21-redis-game-state-management/view
10. EMQ. *MQTT Platform for Real-Time Gaming*. https://www.emqx.com/en/solutions/gaming
11. WebSocket.org. *MQTT vs WebSocket*. https://websocket.org/comparisons/mqtt
12. HiveMQ. *MQTT Essentials*. https://www.hivemq.com/mqtt-protocol/
