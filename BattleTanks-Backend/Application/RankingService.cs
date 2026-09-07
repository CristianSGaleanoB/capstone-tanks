using Microsoft.EntityFrameworkCore;
using BattleTanks_Backend.Infrastructure;

namespace BattleTanks_Backend.Application;

public interface IRankingService
{
    Task<List<RankingEntry>> GetTopRankingAsync(int top = 10);
}

public class RankingService : IRankingService
{
    private readonly AppDbContext _context;
    private readonly IRankingCacheService _rankingCache;

    public RankingService(AppDbContext context, IRankingCacheService rankingCache)
    {
        _context = context;
        _rankingCache = rankingCache;
    }

    public async Task<List<RankingEntry>> GetTopRankingAsync(int top = 10)
    {
        var cached = await _rankingCache.GetTopRankingAsync(top);
        if (cached is not null)
        {
            return cached;
        }

        var fresh = await _context.Players
            .AsNoTracking()
            .OrderByDescending(p => p.Wins)
            .ThenByDescending(p => p.TotalScore)
            .Take(top)
            .Select(p => new RankingEntry
            {
                PlayerId = p.Id,
                PlayerName = p.Username,
                Wins = p.Wins,
                Points = p.TotalScore
            })
            .ToListAsync();

        await _rankingCache.CacheRankingAsync(fresh, TimeSpan.FromMinutes(5));
        return fresh;
    }
}
