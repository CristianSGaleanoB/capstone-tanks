using BattleTanks_Backend.Domain;

namespace BattleTanks_Backend.Application;

public class RoomJoinResult
{
    public RoomJoinOutcome Outcome { get; init; }
    public GameSession? Session { get; init; }

    public static RoomJoinResult Success(GameSession session) =>
        new() { Outcome = RoomJoinOutcome.Success, Session = session };

    public static RoomJoinResult Failure(RoomJoinOutcome outcome) =>
        new() { Outcome = outcome };
}
