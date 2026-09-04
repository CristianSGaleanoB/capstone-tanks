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

        var fresh = await _context.Scores
            .AsNoTracking()
            .OrderByDescending(s => s.Points)
            .Take(top)
            .Select(s => new RankingEntry
            {
                PlayerId = s.PlayerId,
                PlayerName = s.Player != null ? s.Player.Username : string.Empty,
                Points = s.Points
            })
            .ToListAsync();

        await _rankingCache.CacheRankingAsync(fresh, TimeSpan.FromMinutes(5));
        return fresh;
    }
}
