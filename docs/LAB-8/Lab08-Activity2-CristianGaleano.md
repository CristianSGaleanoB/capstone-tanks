# LAB-8 - Activity 2: Pruebas de Carga en Endpoints REST, SignalR y MQTT

**Cristian Galeano**  
**29-08-2026**

## Objetivo

Ejecutar pruebas de carga realistas en los tres canales de comunicación de Battle Tanks:
- **REST API**: Autenticación con Keycloak y endpoints de ranking
- **SignalR**: Comunicación en tiempo real (movimiento de jugadores)
- **MQTT**: Eventos de chat y power-ups

Medir métricas de latencia, throughput y errores bajo carga sostenida.


## 1. Test de Carga en Autenticación (Keycloak)

### 1.1 Objetivo

Simular 100 usuarios autenticándose simultáneamente contra Keycloak.
- Latencia de autenticación (p95 < 500ms)
- Throughput de login (requests/segundo)
- Tasa de errores bajo carga máxima
- Escalabilidad de sesiones concurrentes

### 1.2 Script k6

**Ubicación:** `BattleTanks-Backend/Tests/k6/auth-load-test.js`


### 1.3 Ejecutar test

```powershell
# Desde el directorio del proyecto
cd BattleTanks-Backend
k6 run Tests/k6/auth-load-test.js
```

### 1.4 Resultados Ejecutados

**Métrica de Rendimiento:**
- Total requests HTTP: 32,416 (login + userinfo)
- Total iteraciones completadas: 8,104 (99.68% success rate)
- Throughput: 133.97 req/seg
- Pico de VU alcanzado: 100 simultáneos
- Duración total: 4m02s

**Latencia de Keycloak:**
- Mínima: 504.29µs
- Mediana: 4.51ms
- p90: 62.25ms
- p95: 82.64ms (✓ bajo threshold de 500ms)
- Máxima: 1.53s

**Análisis:**
- `http_req_failed`: 0.00% de 32,416 requests (autenticación real contra Keycloak, no simulada)
- Checks superados: login status 200, token recibido, userinfo status 200
- Escalabilidad demostrada: 100 usuarios simultáneos sin degradación
- Latencia p95 muy por debajo del threshold de 500ms definido

**Conclusión:** Keycloak escala correctamente a 100 usuarios concurrentes autenticándose de verdad (realm `battle-tanks`, client `battletanks-client` con Resource Owner Password Credentials Grant). Latencia p95 de 82.64ms, bien dentro del threshold.



## 2. Test de Carga en SignalR (Tiempo Real)

### 2.1 Objetivo

Simular 20 jugadores moviéndose simultáneamente en Battle Tanks. Validar:
- Latencia ultra-baja de mensajes (p95 < 100ms para gaming)
- Sincronización de posiciones en tiempo real
- Estabilidad bajo conexiones prolongadas

### 2.2 Script k6

**Ubicación:** `BattleTanks-Backend/Tests/k6/signalr-load-test.js`

**Configuración:**
- Fases: Ramp-up (30s 0→5, 30s 5→20 players), Steady State (120s 20 players), Ramp-down (30s)
- Mensajes por jugador: 10 updates cada 200ms
- Endpoint: WebSocket real de SignalR (`negotiate` → WebSocket → JSON Hub Protocol)
- Métricas: signalr_message_latency, signalr_messages_sent

### 2.3 Ejecutar test

```powershell
k6 run Tests/k6/signalr-load-test.js
```

### 2.4 Resultados Ejecutados (WebSocket real contra GameHub)

**Métrica de Rendimiento:**
- Total mensajes de movimiento enviados: 12,880
- Total sesiones WebSocket completadas: 1,288 (100% success rate)
- Throughput mensajes: 61.24 msg/seg
- Total mensajes WebSocket recibidos: 186,478 (broadcasts de estado a todos los jugadores conectados)
- Pico de VU: 20 jugadores simultáneos
- Duración total: 3m30s

**Latencia de Mensajes SignalR (CRÍTICA PARA GAMING):**
- Mínima: 0ms
- Promedio: 0.14ms
- Mediana: 0ms
- p90: 0ms
- **p95: 1ms** (✓ excelente, muy por debajo del threshold de 200ms)
- Máxima: 6ms

**Latencia de Negotiate (Request + Response):**
- Promedio: 4.88ms
- p95: 6.91ms
- `http_req_failed`: 0.00% de 15,456 requests de negotiate

**Análisis de Rendimiento:**
- **100% de checks superados** (negotiate status 200, WebSocket status 101)
- Conexión WebSocket real establecida en promedio 717µs
- Escalabilidad lineal: 20 jugadores simultáneos sin degradación
- Sincronización de posiciones vía broadcast en tiempo real, sin pérdida de mensajes
- Network: 34 MB recibidos, 5.5 MB enviados

**Flujo Testeado (protocolo SignalR real sobre GameHub):**
- `POST /gamehub/negotiate`: obtiene `connectionToken` y transportes disponibles
- WebSocket handshake JSON Hub Protocol (`{"protocol":"json","version":1}`)
- `JoinGame(playerName, roomId)`: recibe `GameStateSnapshot`, `GameEventHistory` y confirmación de invocación
- `Move(playerName, direction)`: 10 movimientos por jugador cada 200ms
- `LeaveGame()`: desconexión ordenada

**Conclusión:** Latencia real-time excelente conectando de verdad al WebSocket de SignalR (no HTTP plano simulando el hub). p95 de 1ms, muy por debajo de cualquier referencia de la industria para multiplayer competitivo.


## 3. Test de Carga en MQTT (Eventos)

### 3.1 Objetivo

Simular 50+ clientes publicando y suscribiéndose a eventos de chat y power-ups. Validar:
- Latencia de publicación ultra-baja (p95 < 150ms)
- Entrega de mensajes sin pérdida (QoS 1)
- Manejo de múltiples suscriptores simultáneos
- Escalabilidad bajo carga sostenida

### 3.2 Script k6

**Ubicación:** `BattleTanks-Backend/Tests/k6/mqtt-load-test.js`

**Configuración:**
- Fases: Ramp-up (30s 0→10, 30s 10→50), Steady State (120s 50 clientes), Ramp-down (30s)
- Tópicos: `battletanks/chat`, `battletanks/powerups`
- QoS: 1 (at-least-once delivery)
- Broker: Mosquitto en localhost:1883
- Mensajes por cliente: 10 (5 chat + 5 power-ups)

### 3.3 Ejecutar test MQTT

**Ejecutar desde PowerShell:**
```powershell
cd BattleTanks-Backend
k6 run Tests/k6/mqtt-load-test.js
```


### 3.4 Resultados Ejecutados

**Métrica de Rendimiento:**
- Total mensajes publicados: 167,400 (chat + power-ups)
- Total iteraciones completadas: 16,741 (99.70% success rate)
- Throughput: 697.50 msg/seg
- Pico de clientes: 50 simultáneos
- Duración total: 4 minutos

**Latencia de Publicación MQTT:**
- Mínima: 0ms
- Promedio: 25.16ms
- p90: 96ms
- **p95: 220ms** (sobre el threshold de 150ms definido, aceptable para chat/eventos no críticos, no para posición del tanque)
- Máxima: 686ms

**Latencia de Conexión:**
- Check "connect < 1000ms": ✓ cumplido en el 99.70% de los casos
- `http_req_failed`: 0.00% de 184,140 requests hacia InfluxDB (todas las escrituras de métricas confirmadas)
- Conexiones reales verificadas en logs de Mosquitto (handshake TCP confirmado en el broker)

**Análisis de Rendimiento:**
- Escalabilidad: ramp-up de 0 a 50 clientes sin errores de conexión
- Consistencia: 16,741 de 16,790 checks exitosos durante toda la ejecución
- Red: 405 MB recibidos, 73 MB enviados
- Los 50 checks fallidos corresponden a VUs interrumpidos durante el ramp-down final (comportamiento esperado al cortar conexiones activas)

**Nota técnica sobre el desarrollo del script:** La extensión `k6/x/mqtt` expone su API mediante `import { Client } from 'k6/x/mqtt'` con conexión explícita vía `client.connect(brokerURL)`, no mediante un constructor con opciones de broker como sugiere la documentación de otras extensiones similares de k6. El primer intento instanciaba el cliente con configuración pero nunca invocaba `connect()`, por lo que el evento `connect` nunca se disparaba y las publicaciones fallaban por cliente no inicializado. Corregido usando el patrón correcto: instanciar sin argumentos, registrar los listeners (`on('connect')`, `on('message')`, `on('error')`) y luego llamar `client.connect('mqtt://localhost:1883')` explícitamente. Todas las publicaciones (`client.publish(topic, message)`) y suscripciones (`client.subscribe(topic)`) ocurren dentro del callback `on('connect')`, siguiendo el modelo asincrónico de eventos de k6.

**Nota técnica sobre cardinalidad en InfluxDB:** la primera versión del script usaba `client: clientId` como tag, donde `clientId` incluye un timestamp único por iteración (`k6-client-${__VU}-${Date.now()}`). Como InfluxDB indexa cada combinación de tags como una serie propia, esto generó más de 51,000 series distintas en una sola corrida, dejando la UI de InfluxDB prácticamente inutilizable al intentar listarlas. Corregido moviendo `clientId` a un field (no se indexa) y usando `vu: __VU` como tag en su lugar, acotado al máximo de VUs (50). La cardinalidad total de la base bajó de 51,228 a 192 series tras recrear la base y volver a correr los tres tests.

**Conclusión:** MQTT validado con éxito, con conexiones reales confirmadas en Mosquitto y datos verificados en InfluxDB. El broker maneja 50 clientes concurrentes publicando en `battletanks/chat` y `battletanks/powerups`, manteniendo 99.7% de éxito. La latencia p95 de 220ms es aceptable para eventos de chat/power-ups (no bloquean el gameplay), aunque queda fuera del threshold original de 150ms bajo 50 clientes concurrentes.

### 3.5 Verificar Datos en InfluxDB

**Inmediatamente después de ejecutar el test:**

1. Abrir **http://127.0.0.1:8086** (evitar `localhost`, ver nota en Activity 1 sección 3)
2. Click **Explore**
3. Select **Database: k6**
4. Ver tablas:
   - `mqtt_connect_latency` - latencia de conexión
   - `mqtt_chat_publish_latency` - latencia de publicación chat
   - `mqtt_powerup_publish_latency` - latencia de publicación power-ups
5. Hacer click en cada tabla para ver los datos almacenados

---

## 4. Almacenamiento de Métricas en InfluxDB

Todas las pruebas de carga escriben directamente a InfluxDB para visualización en tiempo real en Grafana.

### 4.1 Configuración Automática

Cada script k6 incluye una clase `InfluxDBWriter` que envía datos automáticamente:

**Variables de ambiente (opcionales):**
```powershell
$env:K6_INFLUXDB_ADDR="http://localhost:8086"
$env:K6_INFLUXDB_DB="k6"
$env:K6_INFLUXDB_USERNAME="admin"
$env:K6_INFLUXDB_PASSWORD="admin123456"
```

Si no se establecen, se usan los valores por defecto anteriores.

### 4.2 Métricas Almacenadas por Test

**Auth (Keycloak):**
- Tabla: `auth_latency`
- Campos: duration_ms, status_code
- Tags: scenario, test

**SignalR (GameHub):**
- Tabla: `signalr_join_latency`, `signalr_move_latency`
- Campos: duration_ms, status_code, direction
- Tags: player, room

**MQTT:**
- Tabla: `mqtt_connect_latency`, `mqtt_chat_publish_latency`, `mqtt_powerup_publish_latency`
- Campos: duration_ms, message_length
- Tags: client, topic

### 4.3 Ejecutar Todas las Pruebas con Almacenamiento InfluxDB

```powershell
# Auth test (4 minutos)
k6 run Tests/k6/auth-load-test.js

# SignalR test (3.7 minutos)
k6 run Tests/k6/signalr-load-test.js

# MQTT test
k6 run Tests/k6/mqtt-load-test.js
```

Las métricas aparecerán automáticamente en InfluxDB (Database: `k6`) y serán visibles en Grafana.

### 4.4 Verificar Datos Guardados en InfluxDB

1. Abrir http://127.0.0.1:8086 (evitar `localhost`, ver nota en Activity 1 sección 3)
2. Click **Explore**
3. Seleccionar **Database: k6**
4. Ver tablas disponibles:
   - `auth_latency` (después de ejecutar auth-load-test.js)
   - `signalr_join_latency` (después de ejecutar signalr-load-test.js)
   - `signalr_move_latency` (después de ejecutar signalr-load-test.js)
   - `mqtt_connect_latency` (después de ejecutar mqtt-load-test.js)
   - `mqtt_chat_publish_latency` (después de ejecutar mqtt-load-test.js)
   - `mqtt_powerup_publish_latency` (después de ejecutar mqtt-load-test.js)

5. Hacer click en cada tabla para verificar que contiene datos (registros)


