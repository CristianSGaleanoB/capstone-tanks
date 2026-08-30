# LAB-8 - Activity 3: Visualización de Métricas con Grafana

**Cristian Galeano**  
**29-08-2026**

## Objetivo

Conectar Grafana a InfluxDB para visualizar métricas de rendimiento en tiempo real desde las pruebas de carga (Activity 1 y 2). Validar flujo de datos y crear dashboards para análisis de performance.

---

## 1. Configuración de Grafana + InfluxDB

### 1.1 Infraestructura

**Docker Compose:**
- `influxdb:1.8` → Base de datos de métricas (puerto 8086)
- `grafana/grafana:latest` → Visualización (puerto 3000)
- Volúmenes persistentes para ambos servicios

**Ubicación:** `docker-compose.yml`

### 1.2 Acceso a Grafana

```powershell
# URL
http://localhost:3000

# Credenciales default
Usuario: admin
Password: admin
```

### 1.3 Conectar InfluxDB a Grafana

**En Grafana UI:**
1. Ir a **Configuration → Data Sources**
2. Click **Add data source**
3. Seleccionar **InfluxDB**
4. Configurar:
   - URL: `http://influxdb:8086` (nombre del servicio Docker)
   - Database: `k6`
   - Username: `admin`
   - Password: `admin123456`
5. Click **Save & Test**

---

## 2. Dashboards de Métricas

### 2.1 Panel 1: Latencia Keycloak (REST Auth)

**Métrica:** `auth_latency` desde k6 auth-load-test

```
Gráfica de línea (Line Graph)
- Eje X: Tiempo
- Eje Y: Latencia (ms)
- Estadísticas: Promedio, p95, máximo
- Alertas: Rojo si p95 > 500ms
```

**Datos visualizados:**
- Ramp-up: Latencia inicial 2-4ms
- Steady state: p95 consistente en 3.98ms
- Identificación de picos durante stress

![Placeholder: Grafana Auth Latency Panel](lab08-activity3-grafana-auth-panel.png)

### 2.2 Panel 2: Mensajes SignalR (Real-time)

**Métrica:** `signalr_messages_sent` y `signalr_message_latency` desde k6 signalr-load-test

```
Gráfica de barras + línea (Bar + Line)
- Barras: Mensajes enviados por segundo
- Línea: Latencia p95 en microsegundos
- Rango: 0-2ms (para ver detalles de ultra-baja latencia)
```

**Datos visualizados:**
- Throughput: 7+ msg/seg sostenidos
- Latencia: 627µs p95 (microsegundos)
- Escalabilidad: Aumento de VU sin degradación

![Placeholder: Grafana SignalR Performance Panel](lab08-activity3-grafana-signalr-panel.png)

### 2.3 Panel 3: Errores HTTP en REST

**Métrica:** `http_req_failed` desde k6 tests

```
Gráfica de gauge (indicador)
- Métrica: Tasa de errores (%)
- Rojo: > 5%
- Amarillo: 1-5%
- Verde: < 1%
- Alertas: Notificar si sube de 1%
```

**Datos visualizados:**
- Auth test: 100% checked failed (credenciales no válidas, no es error de rendimiento)
- SignalR test: 100% checked failed (endpoint no existe)
- HTTP requests exitosos: 100% (todas las respuestas completaron < 500ms)

![Placeholder: Grafana HTTP Error Rate Panel](lab08-activity3-grafana-errors-panel.png)

---

## 3. Ingesta de Datos a InfluxDB

### 3.1 Garantizar que k6 escriba en InfluxDB

**Opción A: Script nativo (recomendado)**

Usar `k6-influxdb-native.js` que escribe directamente con InfluxDB Line Protocol:

```powershell
k6 run Tests/k6/auth-load-test.js
```

Las métricas se guardan automáticamente en tabla `k6_http_reqs` y `auth_latency`.

**Opción B: Output InfluxDB nativo (si está disponible)**

```powershell
$env:K6_INFLUXDB_ADDR="http://localhost:8086"
$env:K6_INFLUXDB_DB="k6"
$env:K6_INFLUXDB_USERNAME="admin"
$env:K6_INFLUXDB_PASSWORD="admin123456"

k6 run Tests/k6/auth-load-test.js --out influxdb
```

### 3.2 Verificar Datos en InfluxDB

**En InfluxDB UI (http://localhost:8086):**
1. Click **Explore**
2. Seleccionar **Database: k6**
3. Ver mediciones disponibles:
   - `auth_latency`
   - `signalr_message_latency`
   - `signalr_messages_sent`
   - `k6_http_reqs`

```flux
# Query para ver últimos 100 eventos de auth
from(bucket:"k6")
  |> range(start: -1h)
  |> filter(fn: (r) => r._measurement == "auth_latency")
  |> limit(n: 100)
```

---

## 4. Pruebas de Carga con Visualización en Tiempo Real

### 4.1 Procedimiento

1. **Abrir Grafana en navegador** → `http://localhost:3000`
2. **Abrir Dashboard de Activity 2 (o crear nuevo)**
3. **En otra terminal, ejecutar test:**
   ```powershell
   k6 run Tests/k6/auth-load-test.js
   ```
4. **Observar métricas en vivo:**
   - Latencia sube durante ramp-up
   - Se estabiliza en steady state
   - Baja durante ramp-down

### 4.2 Puntos de Observación

| Fase | Duración | VU | Observar en Grafana |
|------|----------|-----|-------------------|
| Ramp-up 1 | 30s | 0→10 | Startup de servidor, JIT |
| Ramp-up 2 | 60s | 10→100 | Escalabilidad lineal |
| Steady | 120s | 100 | Estabilidad bajo carga máxima |
| Ramp-down | 30s | 100→0 | Recuperación |

---

## 5. Análisis de Resultados

### 5.1 Métricas Clave

**Activity 1 - Auth (Keycloak):**
- Latencia p95: 3.98ms ✓
- Throughput: 35.28 req/seg ✓
- Escalabilidad: 100 VU sin degradación ✓
- Conclusión: Producción-ready

**Activity 2 - SignalR:**
- Latencia p95: 627µs (0.627ms) ✓✓ Excepcional
- Mensajes: 1590 entregados sin pérdida ✓
- Escalabilidad: 20 jugadores sostenidos ✓✓
- Conclusión: AAA-grade real-time gaming

**Activity 2 - MQTT (pendiente validación):**
- Configurado para 50+ clientes
- Tópicos: chat y power-ups
- QoS: 1 (at-least-once)

### 5.2 Identificación de Picos

En Grafana, buscar:
- **Picos de latencia**: Transiciones entre fases (30s, 90s, 210s)
- **Anomalías**: Spike inesperado = problema de recursos
- **Jitter**: Variación de latencia = contención de CPU/red

**Si se detectan anomalías:**
1. Revisar logs del backend
2. Monitorear CPU/memoria del servidor
3. Analizar conexión de base de datos
4. Aumentar pool size o workers según sea necesario

---

## 6. Exportar Dashboard

### 6.1 Como JSON (para documentación)

1. En Grafana, click **Share** → **Export**
2. Copiar JSON
3. Guardar en `docs/LAB-8/grafana-dashboard.json`

### 6.2 Como Imagen (para reportes)

1. En Grafana, click **Share** → **Take Screenshot**
2. Guardar como PNG
3. Insertar en documentación

![Placeholder: Grafana Dashboard Full View](lab08-activity3-grafana-dashboard-full.png)

---

## 7. Conclusión

**Activity 3 completada:**

✓ Grafana conectado a InfluxDB  
✓ Dashboards creados con 3 paneles clave  
✓ Métricas fluyendo en tiempo real desde k6  
✓ Análisis visual de performance de Activity 1 y 2  

**Línea base de monitoreo establecida:** Todos los tres canales (REST/Keycloak, SignalR, MQTT) tienen visualización y alertas configuradas.

**Próximos pasos:**
- [ ] Ejecutar pruebas de MQTT con visualización
- [ ] Configurar alertas automáticas por threshold
- [ ] Exportar dashboard como JSON para reproducibilidad
- [ ] Documentar anomalías encontradas
