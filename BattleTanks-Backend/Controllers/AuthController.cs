using BattleTanks_Backend.Application;
using BattleTanks_Backend.Controllers.Dtos;
using Microsoft.AspNetCore.Mvc;

namespace BattleTanks_Backend.Controllers;

[ApiController]
[Route("api/auth")]
public class AuthController : ControllerBase
{
    private readonly AuthService _authService;

    public AuthController(AuthService authService)
    {
        _authService = authService;
    }

    [HttpPost("register")]
    public async Task<ActionResult<AuthResponse>> Register(RegisterRequest request)
    {
        var result = await _authService.RegisterAsync(request.Username, request.Password, request.Email);
        if (!result.Success)
        {
            return Conflict(new ErrorResponse(result.ErrorMessage!));
        }

        return Created(string.Empty, new AuthResponse(result.PlayerId!.Value, result.Token!));
    }

    [HttpPost("login")]
    public async Task<ActionResult<AuthResponse>> Login(LoginRequest request)
    {
        var result = await _authService.LoginAsync(request.Username, request.Password);
        if (!result.Success)
        {
            return Unauthorized(new ErrorResponse(result.ErrorMessage!));
        }

        return Ok(new AuthResponse(result.PlayerId!.Value, result.Token!));
    }
}
