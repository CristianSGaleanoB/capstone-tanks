using System.Text.Json;
using StackExchange.Redis;

namespace BattleTanks_Backend.Application;

public interface IRedisCacheService
{
    Task<T?> GetAsync<T>(string key);
    Task SetAsync<T>(string key, T value, TimeSpan? expiration = null);
    Task DeleteAsync(string key);
    Task<bool> ExistsAsync(string key);
    Task InvalidatePatternAsync(string pattern);
    Task IncrementAsync(string key, long value = 1);
}

public class RedisCacheService : IRedisCacheService
{
    private readonly IConnectionMultiplexer _redis;
    private readonly IDatabase _db;
    private readonly JsonSerializerOptions _jsonOptions;

    public RedisCacheService(IConnectionMultiplexer redis)
    {
        _redis = redis ?? throw new ArgumentNullException(nameof(redis));
        _db = _redis.GetDatabase();
        _jsonOptions = new JsonSerializerOptions { PropertyNameCaseInsensitive = true };
    }

    public async Task<T?> GetAsync<T>(string key)
    {
        var value = await _db.StringGetAsync(key);
        if (!value.HasValue)
            return default;

        return JsonSerializer.Deserialize<T>(value.ToString(), _jsonOptions);
    }

    public async Task SetAsync<T>(string key, T value, TimeSpan? expiration = null)
    {
        var json = JsonSerializer.Serialize(value);
        if (expiration.HasValue)
        {
            await _db.StringSetAsync(key, json, expiration.Value);
        }
        else
        {
            await _db.StringSetAsync(key, json);
        }
    }

    public async Task DeleteAsync(string key)
    {
        await _db.KeyDeleteAsync(key);
    }

    public async Task<bool> ExistsAsync(string key)
    {
        return await _db.KeyExistsAsync(key);
    }

    public async Task InvalidatePatternAsync(string pattern)
    {
        var server = _redis.GetServer(_redis.GetEndPoints().First());
        var keys = server.Keys(pattern: pattern);
        foreach (var key in keys)
        {
            await _db.KeyDeleteAsync(key);
        }
    }

    public async Task IncrementAsync(string key, long value = 1)
    {
        await _db.StringIncrementAsync(key, value);
    }
}

public interface IRankingCacheService
{
    Task<List<RankingEntry>?> GetTopRankingAsync(int top = 10);
    Task CacheRankingAsync(List<RankingEntry> ranking, TimeSpan expiration);
    Task InvalidateRankingAsync();
}

public class RankingCacheService : IRankingCacheService
{
    private readonly IRedisCacheService _cache;
    private const string RankingKey = "ranking:global";
    private const string DefaultExpiration = "5:00";

    public RankingCacheService(IRedisCacheService cache)
    {
        _cache = cache;
    }

    public async Task<List<RankingEntry>?> GetTopRankingAsync(int top = 10)
    {
        var ranking = await _cache.GetAsync<List<RankingEntry>>(RankingKey);
        return ranking?.Take(top).ToList();
    }

    public async Task CacheRankingAsync(List<RankingEntry> ranking, TimeSpan expiration)
    {
        await _cache.SetAsync(RankingKey, ranking, expiration);
    }

    public async Task InvalidateRankingAsync()
    {
        await _cache.DeleteAsync(RankingKey);
    }
}

public class RankingEntry
{
    public int PlayerId { get; set; }
    public string? PlayerName { get; set; }
    public int Wins { get; set; }
    public int Points { get; set; }
    public int Rank { get; set; }
}

public interface ISessionCacheService
{
    Task<string?> GetSessionAsync(string token);
    Task CreateSessionAsync(string token, string userId, TimeSpan expiration);
    Task InvalidateSessionAsync(string token);
    Task<bool> IsSessionValidAsync(string token);
}

public class SessionCacheService : ISessionCacheService
{
    private readonly IRedisCacheService _cache;
    private const string SessionKeyPrefix = "session:";

    public SessionCacheService(IRedisCacheService cache)
    {
        _cache = cache;
    }

    public async Task<string?> GetSessionAsync(string token)
    {
        var key = $"{SessionKeyPrefix}{token}";
        return await _cache.GetAsync<string>(key);
    }

    public async Task CreateSessionAsync(string token, string userId, TimeSpan expiration)
    {
        var key = $"{SessionKeyPrefix}{token}";
        await _cache.SetAsync(key, userId, expiration);
    }

    public async Task InvalidateSessionAsync(string token)
    {
        var key = $"{SessionKeyPrefix}{token}";
        await _cache.DeleteAsync(key);
    }

    public async Task<bool> IsSessionValidAsync(string token)
    {
        var key = $"{SessionKeyPrefix}{token}";
        return await _cache.ExistsAsync(key);
    }
}
