using MqttRealtimeAnalysis;

var builder = WebApplication.CreateBuilder(args);
builder.Services.Configure<MqttOptions>(builder.Configuration.GetSection("Mqtt"));
builder.Services.AddSingleton<MqttEventService>();
builder.Services.AddSingleton<IMqttEventPublisher>(sp => sp.GetRequiredService<MqttEventService>());
builder.Services.AddHostedService(sp => sp.GetRequiredService<MqttEventService>());
builder.Services.AddCors(options => options.AddDefaultPolicy(policy =>
    policy.AllowAnyOrigin().AllowAnyHeader().AllowAnyMethod()));

var app = builder.Build();
app.UseCors();

app.MapGet("/health", (IMqttEventPublisher publisher) => Results.Ok(new
{
    status = "ok",
    mqttConnected = publisher.IsConnected
}));

app.MapPost("/api/messages", async (MessageRequest? request, IMqttEventPublisher publisher, CancellationToken cancellationToken) =>
{
    var errors = MessageValidator.Validate(request);
    if (errors.Count > 0) return Results.ValidationProblem(new Dictionary<string, string[]> { ["message"] = errors.ToArray() });
    if (!publisher.IsConnected) return Results.Problem("MQTT broker is unavailable.", statusCode: StatusCodes.Status503ServiceUnavailable);

    var message = new MessageEvent(request!.EventType!.Trim(), request.Sender!.Trim(), request.Content!.Trim(), DateTimeOffset.UtcNow);
    await publisher.PublishAsync(message, cancellationToken);
    return Results.Accepted(value: message);
});

app.Run();

public partial class Program;
