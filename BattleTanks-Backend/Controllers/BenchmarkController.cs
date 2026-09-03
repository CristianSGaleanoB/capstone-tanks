using BattleTanks_Backend.Application;
using Microsoft.AspNetCore.Mvc;

namespace BattleTanks_Backend.Controllers;

[ApiController]
[Route("api/[controller]")]
public class BenchmarkController : ControllerBase
{
    private readonly IBenchmarkService _benchmarkService;

    public BenchmarkController(IBenchmarkService benchmarkService)
    {
        _benchmarkService = benchmarkService;
    }

    [HttpPost("ranking-query")]
    public async Task<ActionResult<BenchmarkResult>> BenchmarkRankingQuery()
    {
        var result = await _benchmarkService.BenchmarkRankingQueryAsync();
        return Ok(result);
    }

    [HttpPost("ranking-query-cached")]
    public async Task<ActionResult<BenchmarkResult>> BenchmarkRankingQueryCached()
    {
        var result = await _benchmarkService.BenchmarkRankingQueryCachedAsync();
        return Ok(result);
    }

    [HttpPost("player-lookup")]
    public async Task<ActionResult<BenchmarkResult>> BenchmarkPlayerLookup()
    {
        var result = await _benchmarkService.BenchmarkPlayerLookupAsync();
        return Ok(result);
    }

    [HttpPost("bulk-insert")]
    public async Task<ActionResult<BenchmarkResult>> BenchmarkBulkInsert([FromQuery] int recordCount = 100)
    {
        var result = await _benchmarkService.BenchmarkBulkInsertAsync(recordCount);
        return Ok(result);
    }

    [HttpPost("suite")]
    public async Task<ActionResult<object>> RunBenchmarkSuite()
    {
        var results = new
        {
            timestamp = DateTime.UtcNow,
            benchmarks = new
            {
                ranking = await _benchmarkService.BenchmarkRankingQueryAsync(),
                playerLookup = await _benchmarkService.BenchmarkPlayerLookupAsync(),
                bulkInsert100 = await _benchmarkService.BenchmarkBulkInsertAsync(100),
                bulkInsert1000 = await _benchmarkService.BenchmarkBulkInsertAsync(1000)
            }
        };

        return Ok(results);
    }
}
