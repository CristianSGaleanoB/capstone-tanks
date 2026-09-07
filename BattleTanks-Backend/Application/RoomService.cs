using BattleTanks_Backend.Domain;

namespace BattleTanks_Backend.Application;

public class RoomService
{
    private static readonly SemaphoreSlim LifecycleLock = new(1, 1);
    private static readonly TimeSpan EmptyRoomLifetime = TimeSpan.FromMinutes(3);
    private readonly IGameSessionRepository _sessionRepository;

    public RoomService(IGameSessionRepository sessionRepository)
    {
        _sessionRepository = sessionRepository;
    }

    public async Task ReconcileStartupSessionsAsync()
    {
        await LifecycleLock.WaitAsync();
        try
        {
            var rooms = await _sessionRepository.GetAllAsync();
            foreach (var room in rooms)
            {
                if (room.Players.Count > 0)
                {
                    room.Players.Clear();
                    room.EmptySince = DateTime.UtcNow;
                    room.Status = GameSessionStatus.Waiting;
                }
            }
            await _sessionRepository.SaveChangesAsync();
        }
        finally
        {
            LifecycleLock.Release();
        }
    }

    public async Task<List<GameSession>> ListRoomsAsync()
    {
        var rooms = await _sessionRepository.GetAllAsync();
        return rooms
            .Where(r => r.Status == GameSessionStatus.Waiting && r.Players.Count < GameSession.MaxPlayers)
            .ToList();
    }

    public async Task<GameSession> CreateRoomAsync(string? mapName)
    {
        var now = DateTime.UtcNow;
        var session = new GameSession
        {
            MapName = string.IsNullOrWhiteSpace(mapName) ? "map-1" : mapName,
            Status = GameSessionStatus.Waiting,
            CreatedAt = now,
            EmptySince = now,
        };

        await _sessionRepository.AddAsync(session);
        await _sessionRepository.SaveChangesAsync();
        return session;
    }

    public async Task<RoomJoinResult> JoinRoomAsync(int roomId, int playerId)
    {
        await LifecycleLock.WaitAsync();
        try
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

            session.EmptySince = null;

            if (session.Players.Count >= GameSession.MaxPlayers)
            {
                session.Status = GameSessionStatus.InProgress;
            }

            await _sessionRepository.SaveChangesAsync();

            return RoomJoinResult.Success(session);
        }
        finally
        {
            LifecycleLock.Release();
        }
    }

    public async Task LeaveRoomAsync(int roomId, int playerId)
    {
        await LifecycleLock.WaitAsync();
        try
        {
            var session = await _sessionRepository.GetByIdAsync(roomId);
            if (session is null)
            {
                return;
            }

            session.Players.RemoveAll(p => p.PlayerId == playerId);
            if (session.Players.Count == 0)
            {
                session.EmptySince = DateTime.UtcNow;
            }

            if (session.Players.Count < GameSession.MaxPlayers)
            {
                session.Status = GameSessionStatus.Waiting;
            }

            await _sessionRepository.SaveChangesAsync();
        }
        finally
        {
            LifecycleLock.Release();
        }
    }

    public async Task CloseRoomAsync(int roomId)
    {
        await LifecycleLock.WaitAsync();
        try
        {
            await _sessionRepository.DeleteAsync(roomId);
        }
        finally
        {
            LifecycleLock.Release();
        }
    }

    public async Task<int> DeleteExpiredEmptyRoomsAsync()
    {
        await LifecycleLock.WaitAsync();
        try
        {
            return await _sessionRepository.DeleteExpiredEmptyWaitingRoomsAsync(DateTime.UtcNow - EmptyRoomLifetime);
        }
        finally
        {
            LifecycleLock.Release();
        }
    }

    private async Task LeaveOtherRoomsAsync(int playerId, int exceptRoomId)
    {
        var rooms = await _sessionRepository.GetAllAsync();
        foreach (var room in rooms.Where(r => r.Id != exceptRoomId))
        {
            room.Players.RemoveAll(p => p.PlayerId == playerId);
            if (room.Players.Count == 0)
            {
                room.EmptySince = DateTime.UtcNow;
            }

            if (room.Players.Count < GameSession.MaxPlayers)
            {
                room.Status = GameSessionStatus.Waiting;
            }
        }
    }
}
