# LAB-9 - Actividad 3: Herramientas de Benchmarking Alternativas

**Cristian Galeano**


## 1. JMeter escalado a 1000 usuarios

Escalé el plan de JMeter del LAB anterior (`Tests/jmeter/auth-load-test-1000.jmx`) de 100 a 1000 hilos concurrentes contra el login real de Keycloak, con 30 segundos de ramp-up. Los 100 usuarios de prueba (`testuser1`...`testuser100`) que ya existen en el realm no alcanzan para 1000 cuentas distintas, así que los reutilicé con `${__javaScript((${__threadNum}-1)%100+1,)}`, cada usuario de prueba recibe varios logins concurrentes de hilos distintos. Es una práctica común en pruebas de carga reales: lo que se quiere estresar es el endpoint de autenticación, no la unicidad de la cuenta.

Resultado real (1000 requests, 0% error):

![Dashboard de JMeter con 1000 usuarios: 0% error, promedio 64946.06ms, mediana 68877ms](jmeter-1000-dashboard.png)

| Métrica | 100 usuarios (LAB anterior) | 1000 usuarios |
|---------|------------------------------|----------------|
| Promedio | 458.04 ms | **64,946 ms** |
| Mínimo | 45 ms | 1,763 ms |
| Máximo | 2,672 ms | 76,110 ms |
| Mediana | 54 ms | 68,877 ms |
| Throughput | 10.20 tx/s | 10.03 tx/s |
| Errores | 0% | 0% |

El throughput se mantiene casi igual (~10 tx/s en ambos casos), pero el tiempo de espera por request se disparó de milisegundos a **más de un minuto en promedio**. Keycloak no rechazó ninguna petición, las procesó todas, pero encoladas: el contenedor local de Keycloak (un solo proceso, recursos compartidos con el resto de la infraestructura en el mismo Docker Desktop) tiene un límite de procesamiento concurrente real y bajo 1000 logins simultáneos ese límite se nota fuerte. Esto confirma a mayor escala lo que ya había visto con 100 usuarios en la actividad anterior: el cuello de botella real de este sistema no está en mi código, está en la capacidad de Keycloak en este entorno de un solo contenedor.

## 2. k6 para SignalR y MQTT (sustituyendo Gatling)

No pude instalar Gatling, así que usé **k6**, que ya tenía simulaciones reales armadas desde el LAB-8 para estos dos protocolos, ninguno de los dos tiene soporte nativo ni en Gatling ni en k6: `signalr-load-test.js` habla el protocolo JSON de SignalR a mano sobre un WebSocket crudo (handshake, `JoinGame`, `Move`, `LeaveGame`), y `mqtt-load-test.js` usa la extensión `k6/x/mqtt` (k6 la compila sola la primera vez que la detecta en el script, sin que yo tuviera que instalar nada aparte).

**SignalR, 20 jugadores concurrentes, 3.5 minutos** (rampa 5→20→20→0):

![Reporte HTML de k6 para SignalR: 100% checks, threshold p95<200ms cumplido](k6-signalr-summary.png)

| Métrica | Valor |
|---------|-------|
| Mensajes enviados | 12,830 |
| Latencia de mensaje (p95) | 2 ms |
| `http_req_duration` (negociación, p95) | 7.42 ms |
| Errores | 0% |
| Umbral (`p95 < 200ms`) | Cumplido |

**MQTT, 50 publishers concurrentes, 3.5 minutos** (rampa 10→50→50→0):

![Reporte HTML de k6 para MQTT: threshold p95<150ms fallido, p95 real 477ms](k6-mqtt-summary.png)

| Métrica | Valor |
|---------|-------|
| Mensajes publicados | 140,410 |
| Mensajes recibidos (fan-out) | 9,502,859 |
| Latencia de mensaje (p95) | **477 ms** |
| Errores | 0% |
| Umbral (`p95 < 150ms`) | **No cumplido** |

Acá sí encontré una diferencia real entre los dos protocolos bajo carga: SignalR aguantó perfecto con 20 jugadores (2ms de p95), pero MQTT con 50 publishers concurrentes rompió su propio umbral. Corrí el test de MQTT dos veces (una para la medición inicial, otra para generar este reporte HTML) y en ambas falló el umbral, aunque con variación real entre una corrida y otra: 331ms de p95 la primera vez, 477ms la segunda. Esa variación en sí misma es un dato: bajo la misma carga nominal (50 publishers), la latencia de cola de Mosquitto no es estable, cambia corrida a corrida. La razón más probable del problema de fondo no es el broker en sí sino el fan-out: cada mensaje publicado en Mosquitto se reenvía a todos los suscriptores del topic, así que en esta segunda corrida 140 mil mensajes publicados terminaron generando 9.5 millones de mensajes recibidos. Con un solo contenedor de Mosquitto sin tunear (configuración por defecto, sin ajustar `max_queued_messages` ni el tamaño del pool de workers), ese volumen de fan-out es lo que probablemente satura la cola. No lo confirmé mirando la configuración interna de Mosquitto en esta actividad, es una hipótesis con buen respaldo en los números pero queda como algo pendiente de investigar si se quiere optimizar de verdad.

## 3. Apache Bench sustituido por autocannon

Lo probé contra `GET /api/ranking`, el endpoint cacheado en Redis que armé en la Actividad 2.

**1000 requests, 50 conexiones concurrentes:**

| Percentil | Latencia |
|-----------|----------|
| Mediana (p50) | 2 ms |
| p97.5 | 1,415 ms |
| p99 | 1,470 ms |
| Promedio | 62.16 ms |

**Con estrés real (300 conexiones concurrentes, 20 segundos, 160 mil requests totales):**

| Percentil | Latencia |
|-----------|----------|
| Mediana (p50) | 31 ms |
| p97.5 | 72 ms |
| p99 | 176 ms |
| Máximo | 888 ms |

La mediana se mantiene rapidísima en los dos escenarios (2ms y 31ms), lo que confirma que el camino feliz de `RankingCacheService` (cache hit en Redis) sigue siendo veloz incluso con mucha concurrencia. Los percentiles altos (p97.5/p99) sí suben, ahí es donde entra el overhead real de manejar cientos de conexiones HTTP simultáneas contra un solo proceso Kestrel local, no un problema de Redis.

## 4. Monitoreo de Redis en vivo

Con `docker exec capstone-tanks-cache redis-cli monitor` corriendo, lancé una carga de 200 requests (20 conexiones concurrentes) contra `/api/ranking` y capturé el tráfico real hacia Redis: De 200 requests HTTP a `/api/ranking`, **las 200 generaron exactamente un `GET ranking:global` en Redis**, ni una sola pasó a Postgres. Con las estadísticas acumuladas del contenedor completo (`redis-cli info stats`) desde que arranqué las pruebas de esta actividad: **165,093 hits contra solo 69 misses**, un 99.96% de aciertos de caché. Los pocos misses son esperables: pasan cuando el TTL de 5 minutos expira y la siguiente petición tiene que refrescar desde Postgres antes de volver a cachear.

## 5. Alerta en Grafana (Redis > 50ms)

Armé un pipeline real, no solo una regla en el aire: un script nuevo de k6 (`Tests/k6/redis-ranking-latency.js`) que golpea `/api/ranking` repetidamente y escribe cada tiempo de respuesta a InfluxDB (reutilizando el mismo patrón de escritor nativo por línea de protocolo que ya existía desde el LAB-8), y una regla de alerta real creada contra el datasource `InfluxDB-k6` ya existente en Grafana:

- Query: `SELECT mean("duration_ms") FROM "redis_ranking_latency" WHERE $timeFilter` sobre los últimos 5 minutos.
- Condición: `> 50` (ms).
- Evaluación: cada 30 segundos que se mantenga cruzado el umbral.

La verifiqué en vivo dos veces: primero con carga normal (5 usuarios virtuales, promedio 1.28ms) y después con estrés real (300 conexiones simultáneas de `autocannon` corriendo al mismo tiempo que el script de k6), donde el promedio subió a 18.3ms y el máximo individual llegó a 712ms. En ningún caso el promedio de 5 minutos cruzó los 50ms, así que la alerta se mantuvo en estado `inactive` (normal). Confirmé el estado real consultando la API de reglas de Grafana (`/api/prometheus/grafana/api/v1/rules`), no lo asumo: la regla existe, evalúa datos reales de InfluxDB, y hoy no dispara porque el caché de Redis efectivamente aguanta bien incluso bajo carga fuerte. Es un buen resultado, aunque no me deja una captura de la alerta en rojo porque el sistema nunca llegó a ese punto en mis pruebas.

## 6. Comparativa: k6 vs Artillery vs JMeter vs Gatling

De estas cuatro solo tengo experiencia real de uso directo en este proyecto con **k6** y **JMeter** (Artillery no lo usé en ningún LAB, Gatling no lo pude instalar acá), así que la comparación la baso en lo que sí usé más lo que sé de las otras dos por su documentación y diseño:

| Herramienta | Lenguaje de test | Protocolos nativos | Lo que viví con ella en este proyecto |
|-------------|-------------------|---------------------|-----------------------------------------|
| **k6** | JavaScript | HTTP, WebSocket, gRPC (MQTT vía extensión que se auto-compila) | La más flexible acá: sin soporte nativo de SignalR igual pude armar el protocolo JSON a mano sobre WebSocket, y la extensión de MQTT se resolvió sola sin instalar nada aparte. Salida nativa a InfluxDB con un escritor de línea de protocolo simple. |
| **JMeter** | XML (vía GUI o editado a mano) | HTTP, la mayoría de protocolos vía plugins | Portable de verdad (ZIP sin instalador), reporte HTML con dashboard y APDEX incluido de fábrica. El XML es más verboso que un script de k6, pero es sólido para HTTP puro como el login de Keycloak. |
| **Artillery** | YAML/JavaScript | HTTP, WebSocket, Socket.io | No lo usé en este proyecto. Por diseño se parece a k6 en filosofía (scripting ligero) pero con configuración declarativa en YAML en vez de código imperativo; para SignalR tendría el mismo problema que k6, sin soporte nativo. |
| **Gatling** | Scala (o Java DSL en versiones nuevas) | HTTP, WebSocket, JMS | No lo pude instalar en esta máquina (bundle solo descargable desde su sitio oficial, sin mirror portable confiable que pude usar sin admin). Por diseño es la opción con mejor rendimiento a muy alta concurrencia (motor asíncrono sobre Netty), pero tiene la curva de entrada más alta de las cuatro si no se conoce Scala. |

Mi conclusión, con lo que efectivamente pude correr: para este proyecto, que mezcla HTTP normal (Keycloak, `/api/ranking`) con protocolos en tiempo real (SignalR, MQTT), **k6 fue la herramienta más práctica**, porque el mismo lenguaje de script me sirvió para los tres casos (HTTP, WebSocket a mano, y MQTT vía extensión) sin tener que aprender una sintaxis distinta por herramienta. JMeter le gana en pruebas HTTP puras por el dashboard HTML que genera solo, sin que yo tenga que escribir nada de visualización.

## Conclusión

Terminé usando dos sustitutos reales (`autocannon` en vez de `ab`, k6 en vez de Gatling) Con lo que sí pude ejecutar de verdad conseguí evidencia sólida en las dos puntas: JMeter a 1000 usuarios mostró que Keycloak se degrada fuerte bajo carga alta en este entorno de un solo contenedor (65 segundos de promedio, 0% de error), mientras que Redis se mantuvo intacto incluso bajo 300 conexiones concurrentes (99.96% de aciertos de caché acumulados, alerta de Grafana real que nunca tuvo que dispararse). El hallazgo más interesante fue el contraste entre SignalR y MQTT bajo carga: SignalR aguantó perfecto con 20 jugadores, pero MQTT rompió su propio umbral de latencia con 50 publishers, probablemente por el fan-out de mensajes hacia todos los suscriptores del topic en la configuración por defecto de Mosquitto.
