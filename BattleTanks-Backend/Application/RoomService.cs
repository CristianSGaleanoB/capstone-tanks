using BattleTanks_Backend.Domain;

namespace BattleTanks_Backend.Application;

public class RoomService
{
    private readonly IGameSessionRepository _sessionRepository;

    public RoomService(IGameSessionRepository sessionRepository)
    {
        _sessionRepository = sessionRepository;
    }

    public Task<List<GameSession>> ListRoomsAsync() => _sessionRepository.GetAllAsync();

    public async Task<GameSession> CreateRoomAsync(string? mapName)
    {
        var session = new GameSession
        {
            MapName = string.IsNullOrWhiteSpace(mapName) ? "map-1" : mapName,
            Status = GameSessionStatus.Waiting,
        };

        await _sessionRepository.AddAsync(session);
        await _sessionRepository.SaveChangesAsync();
        return session;
    }

    public async Task<RoomJoinResult> JoinRoomAsync(int roomId, int playerId)
    {
        var session = await _sessionRepository.GetByIdAsync(roomId);
        if (session is null)
        {
            return RoomJoinResult.Failure(RoomJoinOutcome.RoomNotFound);
        }

        if (session.Players.Count >= GameSession.MaxPlayers)
        {
            return RoomJoinResult.Failure(RoomJoinOutcome.RoomFull);
        }

        if (session.Players.All(p => p.PlayerId != playerId))
        {
            session.Players.Add(new RoomPlayer { GameSessionId = roomId, PlayerId = playerId });
        }

        if (session.Players.Count >= GameSession.MaxPlayers)
        {
            session.Status = GameSessionStatus.InProgress;
        }

        await _sessionRepository.SaveChangesAsync();

        return RoomJoinResult.Success(session);
    }
}
