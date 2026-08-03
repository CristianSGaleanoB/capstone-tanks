using BattleTanks_Backend.Domain;

namespace BattleTanks_Backend.Application;

public class RoomService
{
    private readonly IGameSessionRepository _sessionRepository;

    public RoomService(IGameSessionRepository sessionRepository)
    {
        _sessionRepository = sessionRepository;
    }

    public async Task<List<GameSession>> ListRoomsAsync()
    {
        var rooms = await _sessionRepository.GetAllAsync();
        return rooms.Where(r => r.Players.Count > 0).ToList();
    }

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

        var alreadyInRoom = session.Players.Any(p => p.PlayerId == playerId);

        if (!alreadyInRoom && session.Players.Count >= GameSession.MaxPlayers)
        {
            return RoomJoinResult.Failure(RoomJoinOutcome.RoomFull);
        }

        await LeaveOtherRoomsAsync(playerId, exceptRoomId: roomId);

        if (!alreadyInRoom)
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

    public async Task LeaveRoomAsync(int roomId, int playerId)
    {
        var session = await _sessionRepository.GetByIdAsync(roomId);
        if (session is null)
        {
            return;
        }

        session.Players.RemoveAll(p => p.PlayerId == playerId);
        await _sessionRepository.SaveChangesAsync();
    }

    private async Task LeaveOtherRoomsAsync(int playerId, int exceptRoomId)
    {
        var rooms = await _sessionRepository.GetAllAsync();
        foreach (var room in rooms.Where(r => r.Id != exceptRoomId))
        {
            room.Players.RemoveAll(p => p.PlayerId == playerId);
        }
    }
}
