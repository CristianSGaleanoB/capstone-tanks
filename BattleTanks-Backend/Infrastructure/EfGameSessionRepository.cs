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

    public Task SaveChangesAsync() => _context.SaveChangesAsync();
}
