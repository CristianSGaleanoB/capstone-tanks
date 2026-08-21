# LAB-7 - ACT 3: Diseño de Base de Datos para Escalabilidad

**Cristian Galeano**  
**20-08-2026**

## 1. Estrategia de Escalabilidad: Presente vs Futuro

Battle Tanks hoy: ~1000 jugadores, cientos de partidas diarias.
Battle Tanks en 1 año: 10,000+ jugadores simultáneos, millones de partidas.

Esta actividad diseña la arquitectura para **escalar 10x sin reescribir código**.

## 2. Sharding: Escalamiento Horizontal

### 2.1 ¿Por Qué Sharding?

```
1 servidor PostgreSQL:
  Max: 10,000 req/seg
  Max storage: 2TB
  
4 servidores sharded:
  Max: 40,000 req/seg (4x)
  Max storage: 8TB (4x)
  
Scaling: LINEAL, no bottleneck
```

### 2.2 Estrategia de Sharding: Por PlayerId

```
PlayerId % 4 = Shard

Shard 0: PlayerId ≡ 0 (mod 4)  [Servidor 1]
Shard 1: PlayerId ≡ 1 (mod 4)  [Servidor 2]
Shard 2: PlayerId ≡ 2 (mod 4)  [Servidor 3]
Shard 3: PlayerId ≡ 3 (mod 4)  [Servidor 4]
```

**Ventajas:**
- Simple de implementar (mod operator)
- Distribuido uniformemente
- Fácil de agregar shards (rehashing es inevitable)

**Desventajas:**
- Ranking global requiere consultar 4 servidores
- Transacciones multi-jugador complicas

### 2.3 Implementación en Aplicación

```csharp
public class ShardSelector
{
    private readonly int _numShards = 4;
    
    public int GetShardId(int playerId)
    {
        return playerId % _numShards;  // Deterministic
    }
    
    public IDbContext GetShardConnection(int playerId)
    {
        int shardId = GetShardId(playerId);
        return _shardConnections[shardId];  // Pool de 4 conexiones
    }
}

// Uso
var shard = shardSelector.GetShardConnection(playerId);
var player = await shard.Players.FindAsync(playerId);
```

### 2.4 Problema: Ranking Global

```csharp
// ❌ INEFICIENTE: Ranking requiere consultar 4 shards
var ranking = new List<Player>();
for (int i = 0; i < 4; i++)
{
    var shard = _shardConnections[i];
    var top10 = await shard.Scores
        .OrderByDescending(s => s.Points)
        .Take(10)
        .ToListAsync();  // 4 queries paralelas
    ranking.AddRange(top10);
}
return ranking.OrderByDescending(p => p.Score).Take(10).ToList();
```

**Latencia:** 4 queries en paralelo = tiempo del query más lento
**Consistencia:** Ranking puede estar desactualizado 2-5 seg

**Solución:** Redis para caché global de ranking (ya implementado en ACT 2)

## 3. Read Replicas: Escalamiento de Lecturas

### 3.1 Patrón Write-Primary, Read-Replicas

```
[Aplicación]
   ↓
   ├─ WRITE: Primary (Postgres 1)
   │
   └─ READ: Replicas (Postgres 2, 3, 4)
```

**Arquitectura:**
```
Primary (Write-only):
  - Recibe todos los UPDATEs/INSERTs de scores
  - Replica a 3 followers vía Streaming Replication
  
Replica 1 (Read-only):
  - SELECT ranking global (de-lagged ~1-2 seg)
  
Replica 2 (Read-only):
  - SELECT player stats
  
Replica 3 (Read-only):
  - Análisis histórico, backups
```

### 3.2 Configuración en appsettings.json

```json
{
  "ConnectionStrings": {
    "Primary": "Host=postgres-primary:5432;Database=battletanks;...",
    "ReadReplica1": "Host=postgres-replica1:5432;Database=battletanks;...",
    "ReadReplica2": "Host=postgres-replica2:5432;Database=battletanks;..."
  },
  "Database": {
    "WriteConnectionString": "Primary",
    "ReadConnectionStrings": ["ReadReplica1", "ReadReplica2"],
    "RoundRobinReadSelections": true
  }
}
```

### 3.3 Implementación en Aplicación

```csharp
public class DbContextSelector
{
    private readonly string _primaryConnection;
    private readonly string[] _readReplicas;
    private int _readIndex = 0;
    
    public AppDbContext GetWriteContext()
    {
        return new AppDbContext(_primaryConnection);
    }
    
    public AppDbContext GetReadContext()
    {
        var replica = _readReplicas[_readIndex % _readReplicas.Length];
        _readIndex++;
        return new AppDbContext(replica);
    }
}

// Uso en servicio
public async Task UpdatePlayerScore(int playerId, int points)
{
    var writeDb = selector.GetWriteContext();
    var player = await writeDb.Players.FindAsync(playerId);
    player.Score += points;
    await writeDb.SaveChangesAsync();  // → Primary
}

public async Task<List<Player>> GetRanking()
{
    var readDb = selector.GetReadContext();  // Round-robin
    return await readDb.Scores
        .AsNoTracking()
        .OrderByDescending(s => s.Points)
        .Take(10)
        .ToListAsync();  // → Read Replica
}
```

**Beneficio:** Writes no bloquean reads en replicas.

## 4. Connection Pooling: Eficiencia de Conexiones

### 4.1 ¿Por Qué Pooling?

Sin pooling:
```
Conexión nueva por cada request
└─ 500ms de overhead de handshake por conexión
└─ Con 1000 req/sec = 500 nuevas conexiones/sec
└─ OS llega a límite, requests rechazadas
```

Con pooling:
```
Pool de 20 conexiones reutilizables
└─ 0ms overhead (conexión ya abierta)
└─ 1000 req/sec = 20 conexiones giradas
└─ CPU bajo, latencia predecible
```

### 4.2 Configuración en Npgsql (EF Core)

```csharp
// Program.cs
builder.Services.AddDbContext<AppDbContext>(options =>
    options.UseNpgsql(
        builder.Configuration.GetConnectionString("Postgres"),
        npgsqlOptions => npgsqlOptions
            .SetPostgresVersion(16, 0)  // PostgreSQL 16
            .EnableRetryOnFailure(
                maxRetryCount: 3,
                maxRetialDelay: TimeSpan.FromSeconds(10),
                errorCodesToAdd: null)));

// appsettings.json
{
  "ConnectionStrings": {
    "Postgres": "Host=localhost;Database=battletanks;Username=postgres;Password=secret;MaxPoolSize=20;MinPoolSize=5;"
  }
}
```

**Parámetros:**
- `MaxPoolSize=20`: Máximo 20 conexiones abiertas simultáneamente
- `MinPoolSize=5`: Mantener 5 conexiones siempre listas
- `EnableRetryOnFailure`: Reconectar si BD cae (transient failures)

## 5. Load Testing: Simulación de Carga Alta

### 5.1 Herramientas Recomendadas

**Apache JMeter:**
```
1. Crear Test Plan
2. Thread Group: 100 threads, 10 segundos
3. HTTP Sampler: POST /api/benchmark/suite
4. Resultados: Latencia, throughput, errores
```

**k6 (Cloudflare):**
```javascript
import http from 'k6/http';
import { check } from 'k6';

export let options = {
  stages: [
    { duration: '30s', target: 100 },  // Ramp-up
    { duration: '1m', target: 100 },   // Steady state
    { duration: '30s', target: 0 },    // Ramp-down
  ],
};

export default function() {
  let res = http.post('http://localhost:5000/api/benchmark/ranking-query');
  check(res, {
    'status is 200': (r) => r.status === 200,
    'latency < 100ms': (r) => r.timings.duration < 100,
  });
}
```

**Predicción (con índices + Redis):**
```
100 jugadores concurrentes:
  Ranking query: 0.1ms × 100 = 10ms total (Redis hit)
  Player lookup: 5ms × 100 = 500ms total (PostgreSQL)
  
Resultado: ~500ms (ok), sin saturation de BD
```

## 6. Estrategia de Monitoreo

### 6.1 Métricas Críticas

```
PostgreSQL:
  - avg query latency (debe estar < 20ms)
  - slow queries (queries > 100ms)
  - connection pool utilization (max 20)
  - disk I/O (reads/sec, writes/sec)
  
Redis:
  - cache hit rate (debe estar > 80% para ranking)
  - evictions (datos borrados por falta de RAM)
  - memory usage (debe estar < 2GB)
  
Aplicación:
  - endpoint latency (p50, p95, p99)
  - error rate (debe estar < 0.1%)
  - requests per second
```

## 7. Plan de Escalamiento Graduado

### 7.1 Fase 1 (Hoy): Single Server

```
1 PostgreSQL + 1 Redis
└─ Soporta: 1000 jugadores simultáneos
└─ Latencia p95: 50ms
```

### 7.2 Fase 2 (3 meses): Read Replicas

```
1 Primary + 2 Read Replicas
└─ Soporta: 5000 jugadores
└─ Latencia p95: 30ms (reads en replicas)
```

![PostgreSQL Streaming Replication Setup](activity3-read-replicas.png)

*Diagrama: Arquitectura Primary-Replica con replicación streaming automática*

### 7.3 Fase 3 (6 meses): Sharding

```
4 Primary shards + 8 Read Replicas
└─ Soporta: 40,000 jugadores
└─ Latencia p95: 50ms (sharding overhead)
```

![Sharding Architecture (PlayerId % 4)](activity3-sharding-topology.png)

*Diagrama: Distribución de jugadores entre 4 shards con router PlayerId % 4*

## 8. Monitoreo y Grafanas

![Latency Monitoring Dashboard](activity3-latency-monitoring.png)

*Captura: Grafana dashboard mostrando p95 latency, query times, connection pool utilization*

![Database Load Test Results](activity3-load-test-results.png)

*Gráfica: Throughput (req/sec) vs Players Connected bajo carga simulada*

## 8. Conclusiones

**Hoy (Battle Tanks 1.0):**
- ✅ Índices B-tree en Score
- ✅ Redis para ranking global
- ✅ Connection pooling (Npgsql 20 conexiones)
- ❌ Sharding (todavía no necesario)
- ❌ Read replicas (todavía no necesario)

**Preparado para escalar 10x** sin cambios de arquitectura.

**Próximos pasos:**
1. Monitorear metricas (latencia, pooling utilization)
2. Cuando Redis cache hit rate < 70%, aumentar TTL o agregar Redis Cluster
3. Cuando latencia p95 > 100ms, agregar Read Replicas
4. Cuando una BD replica alcance 90% CPU, iniciar Sharding
