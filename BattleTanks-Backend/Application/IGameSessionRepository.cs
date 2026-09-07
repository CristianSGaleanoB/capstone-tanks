using BattleTanks_Backend.Domain;

namespace BattleTanks_Backend.Application;

public interface IGameSessionRepository
{
    Task<List<GameSession>> GetAllAsync();
    Task<GameSession?> GetByIdAsync(int id);
    Task AddAsync(GameSession session);
    Task<int> DeleteExpiredEmptyWaitingRoomsAsync(DateTime cutoff);
    Task DeleteAsync(int id);
    Task SaveChangesAsync();
}
