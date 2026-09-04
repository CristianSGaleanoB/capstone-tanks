using BattleTanks_Backend.Domain;

namespace BattleTanks_Backend.Controllers.Dtos;

public record PlayerProfileResponse(string Username, string Email, int GamesPlayed, int Wins, int TotalScore)
{
    public static PlayerProfileResponse From(Player player) => new(
        player.Username,
        player.Email,
        player.GamesPlayed,
        player.Wins,
        player.TotalScore
    );
}
