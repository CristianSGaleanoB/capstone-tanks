using BattleTanks_Backend.Domain;

namespace BattleTanks_Backend.Application;

public interface IPlayerRepository
{
    Task<Player?> GetByKeycloakIdAsync(string keycloakId);
    Task<Player?> GetByUsernameAsync(string username);
    Task<Player?> GetByIdAsync(int id);
    Task AddAsync(Player player);
    Task SaveChangesAsync();
}
