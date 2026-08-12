namespace MqttRealtimeAnalysis;

public sealed record MessageRequest(string? EventType, string? Sender, string? Content);

public sealed record MessageEvent(
    string EventType,
    string Sender,
    string Content,
    DateTimeOffset Timestamp,
    string Source = "backend");

public static class MessageValidator
{
    public static IReadOnlyList<string> Validate(MessageRequest? request)
    {
        if (request is null)
        {
            return ["Request body is required."];
        }

        var errors = new List<string>();
        if (string.IsNullOrWhiteSpace(request.EventType)) errors.Add("eventType is required.");
        if (string.IsNullOrWhiteSpace(request.Sender)) errors.Add("sender is required.");
        if (string.IsNullOrWhiteSpace(request.Content)) errors.Add("content is required.");
        if (request.EventType?.Length > 80) errors.Add("eventType must be 80 characters or fewer.");
        if (request.Sender?.Length > 120) errors.Add("sender must be 120 characters or fewer.");
        if (request.Content?.Length > 2000) errors.Add("content must be 2000 characters or fewer.");
        return errors;
    }
}
