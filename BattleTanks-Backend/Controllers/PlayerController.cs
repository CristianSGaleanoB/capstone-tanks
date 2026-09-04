using BattleTanks_Backend.Application;
using BattleTanks_Backend.Controllers.Dtos;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace BattleTanks_Backend.Controllers;

[ApiController]
[Route("api/players")]
public class PlayerController : ControllerBase
{
    private readonly PlayerProvisioningService _playerProvisioningService;

    public PlayerController(PlayerProvisioningService playerProvisioningService)
    {
        _playerProvisioningService = playerProvisioningService;
    }

    [Authorize]
    [HttpGet("me")]
    public async Task<ActionResult<PlayerProfileResponse>> GetMe()
    {
        var keycloakId = User.FindFirst("sub")!.Value;
        var username = User.FindFirst("preferred_username")?.Value ?? keycloakId;
        var email = User.FindFirst("email")?.Value ?? string.Empty;

        var player = await _playerProvisioningService.GetOrCreateAsync(keycloakId, username, email);

        return Ok(PlayerProfileResponse.From(player));
    }
}
