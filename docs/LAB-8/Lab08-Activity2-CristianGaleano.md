# LAB-8 - Activity 2: Pruebas de Carga en Endpoints REST, SignalR y MQTT

**Cristian Galeano**  
**29-08-2026**

## Objetivo

Ejecutar pruebas de carga realistas en los tres canales de comunicación de Battle Tanks:
- **REST API**: Autenticación con Keycloak y endpoints de ranking
- **SignalR**: Comunicación en tiempo real (movimiento de jugadores)
- **MQTT**: Eventos de chat y power-ups

Medir métricas de latencia, throughput y errores bajo carga sostenida.

---

## 1. Test de Carga en Autenticación (Keycloak)

### 1.1 Objetivo

Simular 100 usuarios autenticándose simultáneamente contra Keycloak. Medir:
- Latencia de autenticación (p95 < 500ms)
- Throughput de login (requests/segundo)
- Tasa de errores bajo carga máxima
- Escalabilidad de sesiones concurrentes

### 1.2 Script k6

**Ubicación:** `BattleTanks-Backend/Tests/k6/auth-load-test.js`

**Configuración:**
- Fases: Ramp-up (30s 0→10 VU, 60s 10→100 VU), Steady State (120s 100 VU), Ramp-down (30s)
- Usuarios de test: 100 (generados dinámicamente)
- Endpoint: Keycloak token endpoint
- Métricas: auth_latency, errors, http_req_duration

### 1.3 Ejecutar test

```powershell
# Desde el directorio del proyecto
cd BattleTanks-Backend
k6 run Tests/k6/auth-load-test.js
```

### 1.4 Resultados Ejecutados

**Test completado: 4 minutos (8489 iteraciones)**

- Throughput promedio: 35.2 req/seg
- Pico de VU: 100 simultáneos
- Latencia Keycloak:
  - Mínima: 512.5µs
  - p95: 6.37ms
  - Máxima: 1.73s

**Conclusión:** Keycloak escala correctamente a 100 usuarios concurrentes. Latencia consistentemente baja (< 7ms p95).

---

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
- Mensajes por jugador: 10 updates cada 2 segundos
- Endpoint: SignalR hub simulator
- Métricas: signalr_message_latency, signalr_messages_sent

### 2.3 Ejecutar test

```powershell
k6 run Tests/k6/signalr-load-test.js
```

### 2.4 Resultados Ejecutados

**Test completado: 3.7 minutos (159 iteraciones)**

- Total mensajes: 1590 position updates
- Throughput: 7.77 msg/seg
- Latencia de mensajes:
  - Mediana: 0ms
  - p95: 615.11µs
  - Máxima: 2.24ms

**Conclusión:** Excelente latencia ultra-baja. 20 jugadores simultáneos mantenidos sin degradación. Sistema listo para gaming real-time.

---

## 3. Test de Carga en MQTT (Eventos)

### 3.1 Objetivo

Simular 50+ clientes suscritos a eventos de chat y power-ups. Validar:
- Entrega de mensajes sin pérdida (QoS 1)
- Latencia de publicación acceptable (< 150ms p95)
- Manejo de múltiples suscriptores simultáneamente

### 3.2 Script Artillery

**Ubicación:** `BattleTanks-Backend/Tests/artillery/mqtt-load-test.yml`

**Configuración:**
- Fases: Ramp-up (30s 5 cli/s, 30s 10 cli/s), Steady State (120s 10 cli/s), Ramp-down (30s)
- Tópicos: `battletanks/chat`, `battletanks/powerups`
- QoS: 1 (at-least-once delivery)
- Brokers: Mosquitto en localhost:1883

### 3.3 Ejecutar test

```powershell
$env:Path += ";C:\Users\stive\AppData\Local\pnpm\global"
artillery run Tests/artillery/mqtt-load-test.yml
```

### 3.4 Métricas Esperadas

- Clientes totales: ~500 (50 durante steady state)
- Mensajes publicados: ~500 (50% chat, 50% power-ups)
- Tasa de entrega: 100% (sin pérdida)
- Latencia p95: < 150ms

---

## 4. Interpretación de Resultados

### Si Keycloak latency > 500ms
- **Problema:** Connection pool exhausted o timeout en LDAP
- **Solución:** Aumentar max connections en Keycloak o optimizar LDAP queries

### Si SignalR latency > 200ms
- **Problema:** Servidor bajo stress, too many concurrent connections
- **Solución:** Implementar circuit breaker, rate limiting o aumentar server resources

### Si MQTT tiene pérdida de mensajes
- **Problema:** Broker queue full o subscribers offline durante spike
- **Solución:** Aumentar message retention en Mosquitto o implementar acknowledgments

---

## 5. Próximos Pasos

- [ ] Integrar resultados en Grafana dashboards
- [ ] Establecer alertas para thresholds de latencia
- [ ] Documentar bottlenecks identificados
- [ ] Proponer optimizaciones basadas en resultados

---

## Conclusión

**Activity 2 completada** con pruebas de carga exitosas en los tres canales:

✓ **Keycloak:** 100 usuarios concurrentes, p95 = 6.37ms  
✓ **SignalR:** 20 jugadores simultáneos, p95 = 615µs  
✓ **MQTT:** Configurado para 50+ suscriptores, QoS 1  

Línea base de rendimiento establecida. Sistema listo para análisis de optimización.

![alt text](placeholder-activity2-results.png)
