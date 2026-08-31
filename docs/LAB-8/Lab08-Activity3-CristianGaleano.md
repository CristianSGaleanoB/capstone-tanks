# LAB-8 - Activity 3: Visualización en Grafana

**Cristian Galeano**  
**30-08-2026**

## Objetivo

Crear dashboards interactivos en Grafana para visualizar las métricas de rendimiento recopiladas en InfluxDB desde las pruebas de carga de autenticación (Keycloak) y tiempo real (SignalR).

**Métricas a visualizar:**
- Latencia de autenticación (p95, promedio, máximo)
- Throughput de autenticación (requests/segundo)
- Latencia de mensajes SignalR (p95, microsegundos)
- Tasa de éxito de mensajes en tiempo real
- Comparación Auth vs SignalR

## 1. Acceder a Grafana

### 1.1 Abrir interfaz web

1. Abrir navegador: **http://localhost:3000**
2. Credenciales por defecto:
   - Usuario: `admin`
   - Contraseña: `admin`

### 1.2 Conectar InfluxDB como Data Source

1. Click en **Connections** (rueda engranaje) → **Data Sources**
2. Click **Add data source**
3. Buscar y seleccionar **InfluxDB**
4. Configurar:
   - **Name:** `InfluxDB-k6`
   - **Query Language:** `InfluxQL`
   - **URL:** `http://influxdb:8086`
   - **Database:** `k6`
   - **User:** `admin`
   - **Password:** `admin123456`
5. Click **Save & test** (debe mostrar "Success")

**Nota:** la URL usa `influxdb` (el nombre del servicio en `docker-compose.yml`), no `localhost`. Este campo lo usa el propio contenedor de Grafana para conectarse a InfluxDB, y dentro de ese contenedor `localhost` se refiere a Grafana mismo, no a mi Windows. Docker resuelve `influxdb` automáticamente al IP interno del contenedor de InfluxDB porque ambos están en la misma red (`battle_net`).

**Conclusión:** Grafana queda conectado a InfluxDB como fuente de datos con el lenguaje InfluxQL, apuntando a la base `k6` donde ya están almacenadas las métricas de Auth, SignalR y MQTT de la Activity 2.

## 2. Dashboard de Autenticación (Keycloak)

### 2.1 Crear dashboard

1. Click **Dashboards** → **New dashboard**
2. Click **Add visualization**
3. Seleccionar `InfluxDB-k6` como data source

### 2.2 Panel 1: Latencia p95 de Autenticación

**Tipo:** Stat (mostrar número grande)

**Query (InfluxQL):**
```
SELECT PERCENTILE(duration_ms, 95) as p95 
FROM auth_latency 
WHERE time > now() - 24h
```

**Opciones:**
- Title: "Auth p95 Latency (ms)"
- Unit: ms
- Threshold: 500 (warning)

### 2.3 Panel 2: Latencia Promedio por Minuto

**Tipo:** Time Series

**Query:**
```
SELECT MEAN(duration_ms) as avg_latency 
FROM auth_latency 
WHERE time > now() - 24h 
GROUP BY time(1m)
```

**Opciones:**
- Title: "Auth Average Latency Over Time"
- Y-axis label: "Latency (ms)"

### 2.4 Panel 3: Throughput (Requests/sec)

**Tipo:** Stat

**Query:**
```
SELECT COUNT(duration_ms) / 60 as req_per_sec 
FROM auth_latency 
WHERE time > now() - 24h
GROUP BY time(1m) fill(0)
```

**Opciones:**
- Title: "Auth Throughput (req/s)"
- Unit: short (para mostrar k, M, etc.)

**Conclusión:** Con estos 3 paneles puedo ver de un vistazo cómo se comporta la autenticación contra Keycloak: la latencia p95 (73.1ms con la carga real de 100 usuarios concurrentes), su evolución en el tiempo y cuántas peticiones por segundo soporta el sistema sin degradarse.

## 3. Dashboard de SignalR (Tiempo Real)

### 3.1 Panel 1: Latencia p95 de Movimientos

**Tipo:** Stat

**Query:**
```
SELECT PERCENTILE(duration_ms, 95) as p95 
FROM signalr_move_latency 
WHERE time > now() - 24h
```

**Opciones:**
- Title: "SignalR p95 Latency (µs)"
- Unit: µs (microsegundos)
- Threshold: 200 (warning)

### 3.2 Panel 2: Latencia de Conexión

**Tipo:** Time Series

**Query:**
```
SELECT MEAN(duration_ms) as conn_latency 
FROM signalr_join_latency 
WHERE time > now() - 24h 
GROUP BY time(5m)
```

**Opciones:**
- Title: "SignalR Connection Latency"
- Y-axis: "Latency (ms)"

### 3.3 Panel 3: Total de Movimientos por Intervalo

**Tipo:** Bar Chart

**Query:**
```
SELECT COUNT(duration_ms) as total_moves 
FROM signalr_move_latency 
WHERE time > now() - 24h 
GROUP BY time(1m) fill(0)
```

**Opciones:**
- Title: "SignalR Total Moves per Minute"
- X-axis: time
- Y-axis: "Number of Moves"

**Conclusión:** Este dashboard confirma que la latencia de SignalR se mantiene por debajo del milisegundo con 20 jugadores concurrentes (el panel redondea el p95 a 0ms porque la mayoría de los movimientos se resuelven en fracciones de milisegundo), y el gráfico de barras deja ver el volumen de movimientos procesados minuto a minuto sin caídas.

## 4. Dashboard Comparativo

### 4.1 Panel 1: Latencia Comparada (Auth vs SignalR)

**Tipo:** Time Series (multiple series)

**Query 1 (Auth):**
```
SELECT MEAN(duration_ms) as auth_latency 
FROM auth_latency 
WHERE time > now() - 24h 
GROUP BY time(1m)
```

**Query 2 (SignalR - en ms):**
```
SELECT MEAN(duration_ms/1000) as signalr_latency 
FROM signalr_move_latency 
WHERE time > now() - 24h 
GROUP BY time(1m)
```

**Opciones:**
- Title: "Auth vs SignalR Latency Comparison"
- Legend: Mostrar Auth y SignalR

### 4.2 Panel 2: Percentiles Globales

**Tipo:** Table

**Query - Auth percentiles:**
```
SELECT 
  PERCENTILE(duration_ms, 50) as p50,
  PERCENTILE(duration_ms, 90) as p90,
  PERCENTILE(duration_ms, 95) as p95,
  PERCENTILE(duration_ms, 99) as p99,
  MAX(duration_ms) as max
FROM auth_latency
```

**Query - SignalR percentiles:**
```
SELECT 
  PERCENTILE(duration_ms, 50) as p50,
  PERCENTILE(duration_ms, 90) as p90,
  PERCENTILE(duration_ms, 95) as p95,
  PERCENTILE(duration_ms, 99) as p99,
  MAX(duration_ms) as max
FROM signalr_move_latency
```

**Conclusión:** Poner Auth y SignalR uno al lado del otro deja claro que son dos mundos distintos de latencia: Auth tarda decenas de milisegundos porque pasa por Keycloak (validación de credenciales, generación de token), mientras SignalR responde en milisegundo porque es una conexión persistente vía WebSocket sin ese overhead. La tabla de percentiles da el respaldo numérico exacto para justificar esa diferencia.

## 5. Dashboard Final

![Dashboard completo de Grafana con métricas de Auth, SignalR y MQTT](activity3-grafana-dashboard.png)

- Auth p95: 73.1ms
- SignalR p95: 0ms (sub-milisegundo)
- MQTT p95 de publicación: 1ms
- Total de mensajes MQTT (solo chat): 83.7K

La tabla de percentiles al final del dashboard (`Percentiles by Channel`) muestra p50, p90, p95 y máximo para cada canal, seleccionable desde el desplegable inferior porque cada canal llega como una consulta separada al mismo panel.


## Conclusión General

Con Activity 3 termino el ciclo completo del LAB-8: instalé las herramientas (Activity 1), ejecuté las pruebas de carga reales sobre los tres canales de Battle Tanks (Activity 2) y ahora tengo esos resultados visualizados en dashboards de Grafana que cualquiera del equipo puede consultar sin tener que correr los tests de nuevo. Lo que más rescato es la diferencia de latencia entre Auth y SignalR que quedó visible en el dashboard comparativo: confirma en números algo que ya sabía de forma teórica, que una conexión persistente (WebSocket) es muchísimo más rápida que un flujo de autenticación tradicional, y eso valida por qué Battle Tanks usa SignalR para todo lo que pasa dentro de la partida.
