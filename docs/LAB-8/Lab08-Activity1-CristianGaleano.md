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

## 3. Instalación de InfluxDB

### 3.1 Opción Recomendada: Docker Compose

**Ventaja:** No requiere instalación local, fácil de levantar/destruir.

**Crear archivo `docker-compose.yml` en `BattleTanks-Backend/`:**

```yaml
version: '3.8'

services:
  # InfluxDB v2
  influxdb:
    image: influxdb:2.7
    container_name: battletanks-influxdb
    environment:
      INFLUXDB_DB: battletanks
      INFLUXDB_ADMIN_USER: admin
      INFLUXDB_ADMIN_PASSWORD: admin123
      INFLUXDB_HTTP_AUTH_ENABLED: "true"
      DOCKER_INFLUXDB_INIT_MODE: setup
      DOCKER_INFLUXDB_INIT_USERNAME: admin
      DOCKER_INFLUXDB_INIT_PASSWORD: admin123456
      DOCKER_INFLUXDB_INIT_ORG: battletanks
      DOCKER_INFLUXDB_INIT_BUCKET: metrics
      DOCKER_INFLUXDB_INIT_RETENTION: 30d
      DOCKER_INFLUXDB_INIT_ADMIN_TOKEN: myAdminToken
    ports:
      - "8086:8086"
    volumes:
      - influxdb-storage:/var/lib/influxdb2
    networks:
      - battletanks-network

  # PostgreSQL (ya existente)
  postgres:
    image: postgres:16
    container_name: battletanks-postgres
    environment:
      POSTGRES_USER: postgres
      POSTGRES_PASSWORD: postgres
      POSTGRES_DB: battletanks
    ports:
      - "5432:5432"
    volumes:
      - postgres-storage:/var/lib/postgresql/data
    networks:
      - battletanks-network

  # Redis (ya existente)
  redis:
    image: redis:7-alpine
    container_name: battletanks-redis
    ports:
      - "6379:6379"
    networks:
      - battletanks-network

volumes:
  influxdb-storage:
  postgres-storage:

networks:
  battletanks-network:
    driver: bridge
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


## 4. Configuración de k6 para Conectar a InfluxDB

### 4.1 Ejecutar test con InfluxDB output


```bash
# Windows (PowerShell)
$env:K6_INFLUXDB_ADDR="http://localhost:8086"
$env:K6_INFLUXDB_DB="battletanks"
$env:K6_INFLUXDB_USERNAME="admin"
$env:K6_INFLUXDB_PASSWORD="admin123456"

k6 run BattleTanks-Backend/Tests/k6/setup.js --out influxdb
```


![alt text](image-4.png)

## 5. Configuración de Artillery para InfluxDB

### 5.1 Crear test básico en Artillery

### 5.2 Ejecutar test

```bash
artillery run BattleTanks-Backend/Tests/artillery/setup.yml
```

![alt text](image-5.png)



## Conclusión

La instalación y configuración de las herramientas de benchmarking está completa. k6 e InfluxDB son las herramientas principales para medir latencia y throughput del backend de Battle Tanks. La configuración de Docker Compose facilita levantar todo el stack local sin dependencias adicionales.

