using System.Text.Json;
using Microsoft.Extensions.Options;
using MQTTnet;
using MQTTnet.Protocol;

namespace BattleTanks_Backend.Application;

public sealed class MqttGameEventArchiveService(
    IOptions<MqttOptions> options,
    IRoomEventHistory history,
    ILogger<MqttGameEventArchiveService> logger) : BackgroundService
{
    private const string TopicFilter = "tanks/rooms/+/+";
    private static readonly JsonSerializerOptions JsonOptions = new(JsonSerializerDefaults.Web);
    private readonly MqttOptions settings = options.Value;
    private readonly MqttClientFactory factory = new();
    private IMqttClient? client;

    protected override async Task ExecuteAsync(CancellationToken stoppingToken)
    {
        client = factory.CreateMqttClient();
        client.ConnectedAsync += OnConnectedAsync;
        client.DisconnectedAsync += OnDisconnectedAsync;
        client.ApplicationMessageReceivedAsync += OnMessageReceivedAsync;

        while (!stoppingToken.IsCancellationRequested)
        {
            try
            {
                if (!client.IsConnected)
                {
                    var mqttOptions = new MqttClientOptionsBuilder()
                        .WithClientId($"{settings.ClientId}-archive-{Environment.MachineName}-{Guid.NewGuid():N}")
                        .WithTcpServer(settings.Host, settings.Port)
                        .WithCleanSession()
                        .Build();
                    await client.ConnectAsync(mqttOptions, stoppingToken);
                }
            }
            catch (OperationCanceledException) when (stoppingToken.IsCancellationRequested)
            {
                break;
            }
            catch (Exception exception)
            {
                logger.LogWarning(exception, "MQTT archive subscriber unavailable at {Host}:{Port}; retrying", settings.Host, settings.Port);
            }

            await Task.Delay(TimeSpan.FromSeconds(5), stoppingToken);
        }
    }

    private async Task OnConnectedAsync(MqttClientConnectedEventArgs _)
    {
        var filter = new MqttTopicFilterBuilder()
            .WithTopic(TopicFilter)
            .WithQualityOfServiceLevel(MqttQualityOfServiceLevel.AtLeastOnce)
            .Build();
        await client!.SubscribeAsync(filter);
        logger.LogInformation("MQTT archive subscriber connected and subscribed to {Topic}", TopicFilter);
    }

    private Task OnDisconnectedAsync(MqttClientDisconnectedEventArgs args)
    {
        logger.LogWarning("MQTT archive subscriber disconnected: {Reason}", args.ReasonString ?? "unknown reason");
        return Task.CompletedTask;
    }

    private async Task OnMessageReceivedAsync(MqttApplicationMessageReceivedEventArgs args)
    {
        var payload = args.ApplicationMessage.ConvertPayloadToString();
        GameMqttEvent? @event;

        try
        {
            @event = JsonSerializer.Deserialize<GameMqttEvent>(payload, JsonOptions);
        }
        catch (JsonException exception)
        {
            logger.LogWarning(exception, "Ignored malformed MQTT game event on {Topic}", args.ApplicationMessage.Topic);
            return;
        }

        if (@event is null || !IsValid(@event, args.ApplicationMessage.Topic))
        {
            logger.LogWarning("Ignored invalid MQTT game event on {Topic}", args.ApplicationMessage.Topic);
            return;
        }

        await history.AppendAsync(@event, payload);
    }

    private static bool IsValid(GameMqttEvent @event, string topic)
    {
        var topicParts = topic.Split('/');
        return @event.EventId != Guid.Empty &&
               @event.RoomId > 0 &&
               @event.OccurredAt != default &&
               topicParts.Length == 4 &&
               topicParts[0] == "tanks" &&
               topicParts[1] == "rooms" &&
               int.TryParse(topicParts[2], out var roomId) &&
               roomId == @event.RoomId &&
               topicParts[3] == @event.TopicCategory &&
               (@event.TopicCategory == "power-ups" || @event.TopicCategory == "collisions" || @event.TopicCategory == "chat");
    }

    public override async Task StopAsync(CancellationToken cancellationToken)
    {
        if (client?.IsConnected == true)
        {
            await client.DisconnectAsync(new MqttClientDisconnectOptionsBuilder().Build(), cancellationToken);
        }

        await base.StopAsync(cancellationToken);
    }
}
