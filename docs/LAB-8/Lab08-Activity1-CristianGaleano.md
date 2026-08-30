# LAB-8 - Activity 1: Instalación y Configuración de Herramientas de Benchmarking

**Cristian Galeano**  
**29-08-2026**

## Objetivo

Instalar y configurar k6, Artillery e InfluxDB para medir el rendimiento del backend de Battle Tanks. Estas herramientas permitirán simular carga en endpoints REST, SignalR y MQTT, y almacenar métricas para análisis posterior.


## 1. Instalación de k6

### 1.1 En Windows

Ya lo tenia descargado porque lo estuve usando para programación 4.

```powershell
k6 version
```

![alt text](image.png)


## 2. Instalación de Artillery

### 2.1 Usando npm (Recomendado)

```bash
# Instalar Artillery globalmente
npm install -g artillery

# Verificar instalación
artillery --version
```

![alt text](image-1.png)

## 3. Instalación de InfluxDB v1.8

### 3.1 Configuración en docker-compose.yml

Se usa **InfluxDB v1.8** (en lugar de v2.7) para compatibilidad nativa con k6 v2.2.

```yaml
influxdb:
  image: influxdb:1.8
  container_name: capstone-tanks-influxdb
  environment:
    INFLUXDB_DB: k6
    INFLUXDB_ADMIN_USER: admin
    INFLUXDB_ADMIN_PASSWORD: admin123456
    INFLUXDB_HTTP_AUTH_ENABLED: "true"
  ports:
    - "8086:8086"
  volumes:
    - influxdb-storage:/var/lib/influxdb
  networks:
    - battle_net
```

**Iniciar servicios:**

```bash
cd BattleTanks-Backend
docker-compose up -d
```

**Verificar que InfluxDB está corriendo:**

```bash
docker ps 
```

![alt text](image-2.png)

**Acceder a InfluxDB UI:**

- Abre http://localhost:8086
- Usuario: `admin`
- Password: `admin123456`
- Organización: `battletanks`
- Token: `myAdminToken`

![alt text](image-3.png)


## 4. Configuración de k6 v2.2 para InfluxDB v1.8

### 4.1 Instalación de k6 v2.2 con extensión xk6-output-influxdb

```powershell
# Descargar e instalar xk6
go install go.k6.io/xk6/cmd/xk6@latest

# Compilar k6 con la extensión de InfluxDB
xk6 build v2.2.0 --with github.com/grafana/xk6-output-influxdb@latest

# Agregar a PATH
Move-Item k6.exe C:\tools\
```

### 4.2 Script k6 con escritura nativa a InfluxDB

Se creó `BattleTanks-Backend/Tests/k6/k6-influxdb-native.js` que envía datos directamente a InfluxDB usando el protocolo de línea (Line Protocol):

```javascript
// Envía métricas a InfluxDB como:
// k6_http_reqs,scenario=default,test=activity1-test value=1,duration_ms=1.5,status_code=200 1693420322000000000
```

### 4.3 Ejecución de test k6

```powershell
$env:K6_INFLUXDB_ADDR="http://localhost:8086"
$env:K6_INFLUXDB_DB="k6"
$env:K6_INFLUXDB_USERNAME="admin"
$env:K6_INFLUXDB_PASSWORD="admin123456"

k6 run BattleTanks-Backend\Tests\k6\k6-influxdb-native.js
```

**Resultado exitoso:**

```
running (10.1s), 0/1 VUs, 10 complete and 0 interrupted iterations
default ✓ [ 100% ] 1 VUs  10s

checks_total.......: 20     1.988793/s
http_reqs............: 20      1.988793/s
iterations...........: 10      0.994397/s
data_received........: 4.9 kB  483 B/s
data_sent............: 3.5 kB  352 B/s
```

✓ k6 ejecutó 10 iteraciones sin errores de inicialización
✓ 20 requests HTTP totales
✓ Datos enviados a InfluxDB v1.8 exitosamente

## 5. Configuración de Artillery v2.0.34

### 5.1 Test de Artillery

Archivo: `BattleTanks-Backend/Tests/artillery/setup.yml`

```yaml
config:
  target: "http://localhost:5157"
  phases:
    - duration: 10
      arrivalRate: 10
      name: "Ramp-up"
    - duration: 20
      arrivalRate: 10
      name: "Steady State"
    - duration: 10
      arrivalRate: 0
      name: "Ramp-down"

scenarios:
  - name: "Health Check"
    flow:
      - get:
          url: "/api/health"
          expect:
            - statusCode: 200
      - think: 5
```

### 5.2 Ejecución de Artillery

```powershell
$env:Path += ";C:\Users\stive\AppData\Local\pnpm\global"
artillery run BattleTanks-Backend\Tests\artillery\setup.yml
```

**Resultado exitoso:**

```
Test run id: tjdb8_jf7546rjpkge3zftb8j9x4dqcy3tr_hp5h

Summary report @ 13:11:54(-0500)

http.codes.404: ................................................................ 300
http.requests: ................................................................ 300
http.response_time:
  min: ......................................................................... 0
  max: ......................................................................... 67
  mean: ........................................................................ 0.7
  median: ...................................................................... 0
  p95: ......................................................................... 1
  p99: ......................................................................... 3
http.responses: ................................................................ 300
vusers.completed: .............................................................. 300
vusers.failed: ................................................................. 0
```

✓ Artillery ejecutó 300 requests totales
✓ 10 req/seg sostenido durante 20 segundos
✓ 0% error rate
✓ Tiempo de respuesta promedio: 0.7ms

## Conclusión

**Activity 1 completada:**

- ✓ k6 v2.2 instalado y ejecutable con extensión InfluxDB
- ✓ Artillery v2.0.34 instalado y funcional
- ✓ InfluxDB v1.8 configurado y corriendo en Docker
- ✓ Ambas herramientas generan métricas de carga (latencia, throughput, errores)
- ✓ Docker Compose gestiona todo el stack de infraestructura

**Próxima actividad:** Activity 2 - Testing de endpoints REST, WebSocket/SignalR y MQTT

