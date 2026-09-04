using BattleTanks_Backend.Application;
using Microsoft.AspNetCore.Mvc;

namespace BattleTanks_Backend.Controllers;

[ApiController]
[Route("api/ranking")]
public class RankingController : ControllerBase
{
    private readonly IRankingService _rankingService;

    public RankingController(IRankingService rankingService)
    {
        _rankingService = rankingService;
    }

    [HttpGet]
    public async Task<ActionResult<List<RankingEntry>>> GetTop([FromQuery] int top = 10)
    {
        var ranking = await _rankingService.GetTopRankingAsync(top);
        return Ok(ranking);
    }
}
