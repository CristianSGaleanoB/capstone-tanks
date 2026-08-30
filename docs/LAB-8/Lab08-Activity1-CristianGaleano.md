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



## 4. Configuración de Artillery v2.0.34

### 4.1 Test de Artillery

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

### 4.2 Ejecución de Artillery

```powershell
$env:Path += ";C:\Users\stive\AppData\Local\pnpm\global"
artillery run BattleTanks-Backend\Tests\artillery\setup.yml
```
![alt text](image-5.png)


