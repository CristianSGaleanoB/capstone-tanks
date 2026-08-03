using BattleTanks_Backend.Domain;

namespace BattleTanks_Backend.Controllers.Dtos;

public record CreateRoomRequest(string? MapName);

public record ErrorResponse(string Message);

public record RoomResponse(int Id, string MapName, string Status, int PlayerCount, int MaxPlayers)
{
    public static RoomResponse From(GameSession session) => new(
        session.Id,
        session.MapName,
        session.Status.ToString(),
        session.Players.Count,
        GameSession.MaxPlayers
    );
}
