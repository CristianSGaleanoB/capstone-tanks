using System.Text.Json;
using Microsoft.Extensions.Options;
using MQTTnet;
using MQTTnet.Protocol;

namespace MqttRealtimeAnalysis;

public sealed class MqttOptions
{
    public string Host { get; init; } = "localhost";
    public int Port { get; init; } = 1883;
    public string Topic { get; init; } = "tanks/events";
    public string ClientId { get; init; } = $"tanks-backend-{Guid.NewGuid():N}";
}

public interface IMqttEventPublisher
{
    bool IsConnected { get; }
    Task PublishAsync(MessageEvent message, CancellationToken cancellationToken = default);
}

public sealed class MqttEventService(
    IOptions<MqttOptions> options,
    ILogger<MqttEventService> logger) : BackgroundService, IMqttEventPublisher
{
    private readonly MqttOptions settings = options.Value;
    private readonly MqttClientFactory factory = new();
    private IMqttClient? client;

    public bool IsConnected => client?.IsConnected == true;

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
                if (!IsConnected)
                {
                    var mqttOptions = new MqttClientOptionsBuilder()
                        .WithClientId(settings.ClientId)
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
                logger.LogWarning(exception, "MQTT broker unavailable at {Host}:{Port}; retrying", settings.Host, settings.Port);
            }

            await Task.Delay(TimeSpan.FromSeconds(5), stoppingToken).ConfigureAwait(false);
        }
    }

    public async Task PublishAsync(MessageEvent message, CancellationToken cancellationToken = default)
    {
        if (!IsConnected || client is null)
        {
            throw new InvalidOperationException("MQTT broker is not connected.");
        }

        var payload = JsonSerializer.Serialize(message, new JsonSerializerOptions(JsonSerializerDefaults.Web));
        var mqttMessage = new MqttApplicationMessageBuilder()
            .WithTopic(settings.Topic)
            .WithPayload(payload)
            .WithQualityOfServiceLevel(MqttQualityOfServiceLevel.AtLeastOnce)
            .Build();
        await client.PublishAsync(mqttMessage, cancellationToken);
    }

    private async Task OnConnectedAsync(MqttClientConnectedEventArgs _)
    {
        logger.LogInformation("MQTT connected to {Host}:{Port}", settings.Host, settings.Port);
        if (client is not null)
        {
            var filter = new MqttTopicFilterBuilder()
                .WithTopic(settings.Topic)
                .WithQualityOfServiceLevel(MqttQualityOfServiceLevel.AtLeastOnce)
                .Build();
            await client.SubscribeAsync(filter);
            logger.LogInformation("MQTT subscribed to {Topic}", settings.Topic);
        }
    }

    private Task OnDisconnectedAsync(MqttClientDisconnectedEventArgs args)
    {
        logger.LogWarning("MQTT disconnected: {Reason}", args.ReasonString ?? "unknown reason");
        return Task.CompletedTask;
    }

    private Task OnMessageReceivedAsync(MqttApplicationMessageReceivedEventArgs args)
    {
        logger.LogInformation("MQTT event received on {Topic}: {Payload}", args.ApplicationMessage.Topic, args.ApplicationMessage.ConvertPayloadToString());
        return Task.CompletedTask;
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
