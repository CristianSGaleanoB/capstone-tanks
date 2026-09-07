using BattleTanks_Backend.Domain;
using BattleTanks_Backend.Infrastructure;
using Microsoft.EntityFrameworkCore;

namespace BattleTanks_Backend.Application;

public interface IMatchResultService
{
    Task RecordMatchResultAsync(string winnerPlayerName, IReadOnlyList<PlayerScore> finalScores);
}

public class MatchResultService(AppDbContext context, IRankingCacheService rankingCache) : IMatchResultService
{
    public async Task RecordMatchResultAsync(string winnerPlayerName, IReadOnlyList<PlayerScore> finalScores)
    {
        var now = DateTime.UtcNow;

        foreach (var entry in finalScores)
        {
            var player = await context.Players.FirstOrDefaultAsync(p => p.Username == entry.PlayerName);
            if (player is null)
            {
                continue;
            }

            player.GamesPlayed++;
            player.TotalScore += entry.Score;
            if (entry.PlayerName == winnerPlayerName)
            {
                player.Wins++;
            }

            context.Scores.Add(new Score
            {
                PlayerId = player.Id,
                Points = entry.Score,
                RecordedAt = now,
            });
        }

        await context.SaveChangesAsync();

        await rankingCache.InvalidateRankingAsync();
    }
}
