using BattleTanks_Backend.Application;
using BattleTanks_Backend.Domain;
using Microsoft.EntityFrameworkCore;

namespace BattleTanks_Backend.Infrastructure;

public class EfGameSessionRepository : IGameSessionRepository
{
    private readonly AppDbContext _context;

    public EfGameSessionRepository(AppDbContext context)
    {
        _context = context;
    }

    public Task<List<GameSession>> GetAllAsync() =>
        _context.GameSessions.Include(gs => gs.Players).ToListAsync();

    public Task<GameSession?> GetByIdAsync(int id) =>
        _context.GameSessions.Include(gs => gs.Players).FirstOrDefaultAsync(gs => gs.Id == id);

    public async Task AddAsync(GameSession session) => await _context.GameSessions.AddAsync(session);

    public Task<int> DeleteExpiredEmptyWaitingRoomsAsync(DateTime cutoff) =>
        _context.GameSessions
            .Where(session =>
                session.Status == GameSessionStatus.Waiting &&
                session.EmptySince != null &&
                session.EmptySince <= cutoff &&
                !session.Players.Any())
            .ExecuteDeleteAsync();

    public async Task DeleteAsync(int id) =>
        await _context.GameSessions.Where(session => session.Id == id).ExecuteDeleteAsync();

    public Task SaveChangesAsync() => _context.SaveChangesAsync();
}
