using System.Text.Json;
using StackExchange.Redis;

namespace BattleTanks_Backend.Application;

public sealed class RedisOptions
{
    public const string SectionName = "Redis";

    public string ConnectionString { get; init; } = "localhost:6379,abortConnect=false";
}

public interface IRoomEventHistory
{
    Task AppendAsync(GameMqttEvent @event, string serializedEvent, CancellationToken cancellationToken = default);
    Task<IReadOnlyList<GameMqttEvent>> GetAsync(int roomId, CancellationToken cancellationToken = default);
}

public sealed class RedisRoomEventHistory(
    IConnectionMultiplexer redis,
    ILogger<RedisRoomEventHistory> logger) : IRoomEventHistory
{
    private const int MaximumEvents = 50;
    private static readonly TimeSpan Retention = TimeSpan.FromHours(24);
    private static readonly JsonSerializerOptions JsonOptions = new(JsonSerializerDefaults.Web);

    public async Task AppendAsync(GameMqttEvent @event, string serializedEvent, CancellationToken cancellationToken = default)
    {
        try
        {
            var database = redis.GetDatabase();
            var key = HistoryKey(@event.RoomId);
            var batch = database.CreateBatch();
            var push = batch.ListLeftPushAsync(key, serializedEvent);
            var trim = batch.ListTrimAsync(key, 0, MaximumEvents - 1);
            var expire = batch.KeyExpireAsync(key, Retention);
            batch.Execute();
            await Task.WhenAll(push, trim, expire).WaitAsync(cancellationToken);
        }
        catch (Exception exception) when (exception is RedisException or TimeoutException)
        {
            logger.LogWarning(exception, "Unable to archive MQTT game event {EventId} for room {RoomId} in Redis", @event.EventId, @event.RoomId);
        }
    }

    public async Task<IReadOnlyList<GameMqttEvent>> GetAsync(int roomId, CancellationToken cancellationToken = default)
    {
        try
        {
            var values = await redis.GetDatabase().ListRangeAsync(HistoryKey(roomId), 0, MaximumEvents - 1).WaitAsync(cancellationToken);
            return values
                .Select(value => JsonSerializer.Deserialize<GameMqttEvent>(value.ToString(), JsonOptions))
                .OfType<GameMqttEvent>()
                .Reverse()
                .ToArray();
        }
        catch (Exception exception) when (exception is RedisException or TimeoutException)
        {
            logger.LogWarning(exception, "Unable to restore MQTT game-event history for room {RoomId} from Redis", roomId);
            return [];
        }
    }

    private static RedisKey HistoryKey(int roomId) => $"tanks:rooms:{roomId}:events";
}
