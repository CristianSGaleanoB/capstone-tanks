using System.Diagnostics;
using BattleTanks_Backend.Domain;
using BattleTanks_Backend.Infrastructure;
using Microsoft.EntityFrameworkCore;

namespace BattleTanks_Backend.Application;

public interface IBenchmarkService
{
    Task<BenchmarkResult> BenchmarkRankingQueryAsync();
    Task<BenchmarkResult> BenchmarkRankingQueryCachedAsync();
    Task<BenchmarkResult> BenchmarkPlayerLookupAsync();
    Task<BenchmarkResult> BenchmarkBulkInsertAsync(int recordCount);
}

public class BenchmarkService : IBenchmarkService
{
    private readonly AppDbContext _context;
    private readonly IRankingCacheService _rankingCache;
    private const int WarmupIterations = 2;
    private const int MeasuredIterations = 5;

    public BenchmarkService(AppDbContext context, IRankingCacheService rankingCache)
    {
        _context = context;
        _rankingCache = rankingCache;
    }

    public async Task<BenchmarkResult> BenchmarkRankingQueryAsync()
    {
        var times = new List<long>();

        // Warmup
        for (int i = 0; i < WarmupIterations; i++)
        {
            _ = await _context.Scores
                .AsNoTracking()
                .OrderByDescending(s => s.Points)
                .Take(10)
                .ToListAsync();
        }

        // Measured iterations
        for (int i = 0; i < MeasuredIterations; i++)
        {
            var sw = Stopwatch.StartNew();
            _ = await _context.Scores
                .AsNoTracking()
                .OrderByDescending(s => s.Points)
                .Take(10)
                .ToListAsync();
            sw.Stop();
            times.Add(sw.ElapsedMilliseconds);
        }

        return new BenchmarkResult
        {
            OperationName = "SELECT Top 10 Ranking",
            Iterations = MeasuredIterations,
            AverageMs = times.Average(),
            MinMs = times.Min(),
            MaxMs = times.Max(),
            TotalMs = times.Sum()
        };
    }

    public async Task<BenchmarkResult> BenchmarkRankingQueryCachedAsync()
    {
        // Warmup: first call is a cache miss (queries Postgres and populates Redis),
        // every call after is a cache hit.
        await GetRankingCachedAsync();

        var times = new List<long>();

        for (int i = 0; i < MeasuredIterations; i++)
        {
            var sw = Stopwatch.StartNew();
            _ = await GetRankingCachedAsync();
            sw.Stop();
            times.Add(sw.ElapsedMilliseconds);
        }

        return new BenchmarkResult
        {
            OperationName = "SELECT Top 10 Ranking (Redis cached)",
            Iterations = MeasuredIterations,
            AverageMs = times.Average(),
            MinMs = times.Min(),
            MaxMs = times.Max(),
            TotalMs = times.Sum()
        };
    }

    private async Task<List<RankingEntry>> GetRankingCachedAsync()
    {
        var cached = await _rankingCache.GetTopRankingAsync(10);
        if (cached is not null)
        {
            return cached;
        }

        var fresh = await _context.Scores
            .AsNoTracking()
            .OrderByDescending(s => s.Points)
            .Take(10)
            .Select(s => new RankingEntry
            {
                PlayerId = s.PlayerId,
                PlayerName = s.Player != null ? s.Player.Username : string.Empty,
                Points = s.Points
            })
            .ToListAsync();

        await _rankingCache.CacheRankingAsync(fresh, TimeSpan.FromMinutes(5));
        return fresh;
    }

    public async Task<BenchmarkResult> BenchmarkPlayerLookupAsync()
    {
        var playerIds = await _context.Players
            .Select(p => p.Id)
            .Take(10)
            .ToListAsync();

        var times = new List<long>();

        // Warmup
        for (int i = 0; i < WarmupIterations; i++)
        {
            foreach (var id in playerIds)
            {
                _ = await _context.Players
                    .AsNoTracking()
                    .FirstOrDefaultAsync(p => p.Id == id);
            }
        }

        // Measured
        for (int i = 0; i < MeasuredIterations; i++)
        {
            var sw = Stopwatch.StartNew();
            foreach (var id in playerIds)
            {
                _ = await _context.Players
                    .AsNoTracking()
                    .FirstOrDefaultAsync(p => p.Id == id);
            }
            sw.Stop();
            times.Add(sw.ElapsedMilliseconds);
        }

        return new BenchmarkResult
        {
            OperationName = "Player Lookup by ID (10 queries)",
            Iterations = MeasuredIterations,
            AverageMs = times.Average(),
            MinMs = times.Min(),
            MaxMs = times.Max(),
            TotalMs = times.Sum()
        };
    }

    public async Task<BenchmarkResult> BenchmarkBulkInsertAsync(int recordCount)
    {
        // Get existing player IDs to avoid FK constraint violations
        var existingPlayerIds = await _context.Players
            .Select(p => p.Id)
            .Take(10)
            .ToListAsync();

        if (!existingPlayerIds.Any())
        {
            return new BenchmarkResult
            {
                OperationName = $"Bulk Insert {recordCount} Score records",
                Iterations = 0,
                AverageMs = 0,
                MinMs = 0,
                MaxMs = 0,
                TotalMs = 0,
                RecordsProcessed = 0
            };
        }

        var times = new List<long>();

        for (int iteration = 0; iteration < MeasuredIterations; iteration++)
        {
            var scores = Enumerable.Range(1, recordCount)
                .Select((_, i) => new Score
                {
                    PlayerId = existingPlayerIds[i % existingPlayerIds.Count],
                    Points = Random.Shared.Next(0, 1000),
                    RecordedAt = DateTime.UtcNow
                })
                .ToList();

            var sw = Stopwatch.StartNew();

            _context.Scores.AddRange(scores);
            await _context.SaveChangesAsync();

            sw.Stop();
            times.Add(sw.ElapsedMilliseconds);

            // Clean up for next iteration
            _context.Scores.RemoveRange(scores);
            await _context.SaveChangesAsync();
        }

        return new BenchmarkResult
        {
            OperationName = $"Bulk Insert {recordCount} Score records",
            Iterations = MeasuredIterations,
            AverageMs = times.Average(),
            MinMs = times.Min(),
            MaxMs = times.Max(),
            TotalMs = times.Sum(),
            RecordsProcessed = recordCount * MeasuredIterations
        };
    }
}

public class BenchmarkResult
{
    public required string OperationName { get; set; }
    public int Iterations { get; set; }
    public double AverageMs { get; set; }
    public long MinMs { get; set; }
    public long MaxMs { get; set; }
    public long TotalMs { get; set; }
    public int RecordsProcessed { get; set; }

    public override string ToString()
    {
        return $"""
            Operation: {OperationName}
            Iterations: {Iterations}
            Average: {AverageMs:F2}ms
            Min: {MinMs}ms
            Max: {MaxMs}ms
            Total: {TotalMs}ms
            {(RecordsProcessed > 0 ? $"Records Processed: {RecordsProcessed}" : "")}
            """;
    }
}
