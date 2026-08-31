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

**Conclusión:** k6 ya estaba instalado de un lab anterior y respondió bien al `k6 version`, así que arranco Activity 1 con la herramienta principal de pruebas de carga lista para usar.

## 2. Instalación de Artillery

### 2.1 Usando npm (Recomendado)

```bash
# Instalar Artillery globalmente
npm install -g artillery

# Verificar instalación
artillery --version
```

![alt text](image-1.png)

**Conclusión:** Artillery quedó instalado como segunda herramienta de carga, esta usa configuración en YAML en vez de JavaScript como k6, así que me sirve para comparar dos formas distintas de armar pruebas de carga.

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

**Verificar que InfluxDB responde:**

InfluxDB v1.8 open source no trae una interfaz web propia (esa es una función exclusiva de la v2.x). Para confirmar que el servicio está arriba y autenticando bien, alcanza con que responda su endpoint de salud:

- URL base: `http://127.0.0.1:8086` (usar la IP directa, no `localhost`, para evitar el retraso de varios segundos que Windows agrega intentando resolver por IPv6 primero en este puerto)
- Usuario: `admin`
- Password: `admin123456`
- Base de datos: `k6`

![alt text](image-3.png)

**Conclusión:** con InfluxDB v1.8 corriendo y autenticado, ya tengo el lugar donde van a caer todas las métricas que genere con k6 más adelante. La v1.8 usa el modelo clásico de usuario y contraseña en vez de organización y token como la v2.x, así que ese fue el ajuste real que tuve que hacer para que todo encajara. Como esta versión no tiene UI propia, la visualización de los datos queda para Grafana en la Activity 3.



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

**Conclusión:** con este test de humo confirmo que Artillery apunta bien al backend y que el endpoint `/api/health` responde 200 bajo carga básica, antes de meterme a diseñar los tests más pesados de la Activity 2.

## Conclusión General

Con esto termino la Activity 1: tengo k6, Artillery e InfluxDB v1.8 instalados y hablando entre sí, cada uno cumpliendo un rol distinto. k6 y Artillery son los generadores de carga (uno en JavaScript, el otro en YAML) e InfluxDB es donde van a quedar guardadas todas las métricas que produzcan. Con esta base lista, en la Activity 2 ya puedo enfocarme en diseñar pruebas de carga reales sobre los tres canales de comunicación de Battle Tanks, sin tener que preocuparme por la infraestructura.
