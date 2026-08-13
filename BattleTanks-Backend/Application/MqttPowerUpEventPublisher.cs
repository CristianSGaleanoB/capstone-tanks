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

public interface IPowerUpEventPublisher
{
    void Publish(PowerUpMqttEvent @event);
}

public sealed record PowerUpMqttEvent(
    Guid EventId,
    string EventType,
    int RoomId,
    DateTimeOffset OccurredAt,
    string? PowerUpId,
    PowerUpType Type,
    string? PlayerName,
    int? X,
    int? Y)
{
    public static PowerUpMqttEvent Spawned(int roomId, PowerUpState powerUp) =>
        new(Guid.NewGuid(), "power-up.spawned", roomId, DateTimeOffset.UtcNow, powerUp.Id, powerUp.Type, null, powerUp.X, powerUp.Y);

    public static PowerUpMqttEvent Collected(int roomId, PowerUpTickResult result) =>
        new(Guid.NewGuid(), "power-up.collected", roomId, DateTimeOffset.UtcNow, result.PowerUpId, result.Type, result.PlayerName, null, null);

    public static PowerUpMqttEvent EffectEnded(int roomId, PowerUpTickResult result) =>
        new(Guid.NewGuid(), "power-up.effect-ended", roomId, DateTimeOffset.UtcNow, null, result.Type, result.PlayerName, null, null);

    public string Topic => $"tanks/rooms/{RoomId}/power-ups";
}

public sealed class MqttPowerUpEventPublisher(
    IOptions<MqttOptions> options,
    ILogger<MqttPowerUpEventPublisher> logger) : BackgroundService, IPowerUpEventPublisher
{
    private readonly MqttOptions settings = options.Value;
    private readonly Channel<PowerUpMqttEvent> events = Channel.CreateBounded<PowerUpMqttEvent>(
        new BoundedChannelOptions(256) { FullMode = BoundedChannelFullMode.Wait, SingleReader = true });
    private readonly MqttClientFactory factory = new();
    private IMqttClient? client;

    public void Publish(PowerUpMqttEvent @event)
    {
        if (!events.Writer.TryWrite(@event))
        {
            logger.LogWarning("Dropped MQTT power-up event {EventId} because the publish queue is full", @event.EventId);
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
        logger.LogInformation("Connected MQTT power-up publisher to {Host}:{Port}", settings.Host, settings.Port);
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
