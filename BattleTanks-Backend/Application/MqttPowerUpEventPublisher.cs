using System.Text.Json;
using System.Threading.Channels;
using Microsoft.Extensions.Options;
using MQTTnet;
using MQTTnet.Protocol;

namespace BattleTanks_Backend.Application;

public sealed class MqttOptions
{
    public const string SectionName = "Mqtt";

    public string Host { get; init; } = "localhost";
    public int Port { get; init; } = 1883;
    public string ClientId { get; init; } = "battle-tanks-backend";
}

public interface IGameEventPublisher
{
    void Publish(GameMqttEvent @event);
}

public sealed record GameMqttEvent(
    Guid EventId,
    string EventType,
    int RoomId,
    DateTimeOffset OccurredAt,
    string TopicCategory,
    string? PowerUpId = null,
    PowerUpType? Type = null,
    string? PlayerName = null,
    string? OwnerPlayerName = null,
    string? HitPlayerName = null,
    int? X = null,
    int? Y = null,
    int? RemainingHealth = null,
    bool? TargetDestroyed = null,
    string? Message = null)
{
    public static GameMqttEvent ChatMessage(int roomId, string playerName, string message) =>
        new(Guid.NewGuid(), "chat.message", roomId, DateTimeOffset.UtcNow, "chat", PlayerName: playerName, Message: message);

    public static GameMqttEvent Spawned(int roomId, PowerUpState powerUp) =>
        new(Guid.NewGuid(), "power-up.spawned", roomId, DateTimeOffset.UtcNow, "power-ups", powerUp.Id, powerUp.Type, X: powerUp.X, Y: powerUp.Y);

    public static GameMqttEvent Collected(int roomId, PowerUpTickResult result) =>
        new(Guid.NewGuid(), "power-up.collected", roomId, DateTimeOffset.UtcNow, "power-ups", result.PowerUpId, result.Type, result.PlayerName);

    public static GameMqttEvent EffectEnded(int roomId, PowerUpTickResult result) =>
        new(Guid.NewGuid(), "power-up.effect-ended", roomId, DateTimeOffset.UtcNow, "power-ups", Type: result.Type, PlayerName: result.PlayerName);

    public static GameMqttEvent TankHit(int roomId, BulletTickResult result) =>
        new(Guid.NewGuid(), result.HitPlayerHealth <= 0 ? "tank.destroyed" : "tank.hit", roomId, DateTimeOffset.UtcNow, "collisions",
            OwnerPlayerName: result.OwnerPlayerName, HitPlayerName: result.HitPlayerName, X: result.X, Y: result.Y,
            RemainingHealth: result.HitPlayerHealth, TargetDestroyed: result.HitPlayerHealth <= 0);

    public string Topic => $"tanks/rooms/{RoomId}/{TopicCategory}";
}

public sealed class MqttGameEventPublisher(
    IOptions<MqttOptions> options,
    ILogger<MqttGameEventPublisher> logger) : BackgroundService, IGameEventPublisher
{
    private readonly MqttOptions settings = options.Value;
    private readonly Channel<GameMqttEvent> events = Channel.CreateBounded<GameMqttEvent>(
        new BoundedChannelOptions(256) { FullMode = BoundedChannelFullMode.Wait, SingleReader = true });
    private readonly MqttClientFactory factory = new();
    private IMqttClient? client;

    public void Publish(GameMqttEvent @event)
    {
        if (!events.Writer.TryWrite(@event))
        {
            logger.LogWarning("Dropped MQTT game event {EventId} because the publish queue is full", @event.EventId);
        }
    }

    protected override async Task ExecuteAsync(CancellationToken stoppingToken)
    {
        client = factory.CreateMqttClient();

        await foreach (var @event in events.Reader.ReadAllAsync(stoppingToken))
        {
            try
            {
                await EnsureConnectedAsync(stoppingToken);
                var message = new MqttApplicationMessageBuilder()
                    .WithTopic(@event.Topic)
                    .WithPayload(JsonSerializer.Serialize(@event, new JsonSerializerOptions(JsonSerializerDefaults.Web)))
                    .WithQualityOfServiceLevel(MqttQualityOfServiceLevel.AtLeastOnce)
                    .Build();
                await client.PublishAsync(message, stoppingToken);
            }
            catch (OperationCanceledException) when (stoppingToken.IsCancellationRequested)
            {
                break;
            }
            catch (Exception exception)
            {
                logger.LogWarning(exception, "Failed to publish MQTT power-up event {EventId} to {Topic}", @event.EventId, @event.Topic);
            }
        }
    }

    private async Task EnsureConnectedAsync(CancellationToken cancellationToken)
    {
        if (client?.IsConnected == true)
        {
            return;
        }

        var mqttOptions = new MqttClientOptionsBuilder()
            .WithClientId($"{settings.ClientId}-{Environment.MachineName}-{Guid.NewGuid():N}")
            .WithTcpServer(settings.Host, settings.Port)
            .WithCleanSession()
            .Build();

        await client!.ConnectAsync(mqttOptions, cancellationToken);
        logger.LogInformation("Connected MQTT game-event publisher to {Host}:{Port}", settings.Host, settings.Port);
    }

    public override async Task StopAsync(CancellationToken cancellationToken)
    {
        events.Writer.TryComplete();
        if (client?.IsConnected == true)
        {
            await client.DisconnectAsync(new MqttClientDisconnectOptionsBuilder().Build(), cancellationToken);
        }

        await base.StopAsync(cancellationToken);
    }
}
