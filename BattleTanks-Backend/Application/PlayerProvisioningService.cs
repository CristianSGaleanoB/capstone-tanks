using BattleTanks_Backend.Domain;

namespace BattleTanks_Backend.Application;

public class PlayerProvisioningService
{
    private readonly IPlayerRepository _playerRepository;

    public PlayerProvisioningService(IPlayerRepository playerRepository)
    {
        _playerRepository = playerRepository;
    }

    public async Task<Player> GetOrCreateAsync(string keycloakId, string username, string email)
    {
        var existing = await _playerRepository.GetByKeycloakIdAsync(keycloakId);
        if (existing is not null)
        {
            return existing;
        }

        var player = new Player
        {
            KeycloakId = keycloakId,
            Username = username,
            Email = email,
        };

        await _playerRepository.AddAsync(player);
        await _playerRepository.SaveChangesAsync();
        return player;
    }
}
