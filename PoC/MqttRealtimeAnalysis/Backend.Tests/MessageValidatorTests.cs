using MqttRealtimeAnalysis;
using Xunit;

namespace MqttRealtimeAnalysis.Tests;

public sealed class MessageValidatorTests
{
    [Fact]
    public void AcceptsCompleteMessage()
    {
        var errors = MessageValidator.Validate(new MessageRequest("player.joined", "alice", "Alice joined room 42."));
        Assert.Empty(errors);
    }

    [Fact]
    public void ReportsMissingFieldsWithoutBroker()
    {
        var errors = MessageValidator.Validate(new MessageRequest("", "", ""));
        Assert.Equal(3, errors.Count);
    }

    [Fact]
    public void RejectsOversizedContent()
    {
        var errors = MessageValidator.Validate(new MessageRequest("event", "sender", new string('x', 2001)));
        Assert.Contains("content must be 2000 characters or fewer.", errors);
    }
}
