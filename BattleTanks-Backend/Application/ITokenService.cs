using BattleTanks_Backend.Domain;

namespace BattleTanks_Backend.Application;

public interface ITokenService
{
    string GenerateToken(Player player);
    int? ValidatePlayerToken(string token);
}
