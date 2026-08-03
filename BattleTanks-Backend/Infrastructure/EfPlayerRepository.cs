using BattleTanks_Backend.Application;
using BattleTanks_Backend.Domain;
using Microsoft.EntityFrameworkCore;

namespace BattleTanks_Backend.Infrastructure;

public class EfPlayerRepository : IPlayerRepository
{
    private readonly AppDbContext _context;

    public EfPlayerRepository(AppDbContext context)
    {
        _context = context;
    }

    public Task<Player?> GetByKeycloakIdAsync(string keycloakId) =>
        _context.Players.FirstOrDefaultAsync(p => p.KeycloakId == keycloakId);

    public Task<Player?> GetByUsernameAsync(string username) =>
        _context.Players.FirstOrDefaultAsync(p => p.Username == username);

    public Task<Player?> GetByIdAsync(int id) =>
        _context.Players.FirstOrDefaultAsync(p => p.Id == id);

    public async Task AddAsync(Player player) => await _context.Players.AddAsync(player);

    public Task SaveChangesAsync() => _context.SaveChangesAsync();
}
