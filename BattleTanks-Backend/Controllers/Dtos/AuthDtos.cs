namespace BattleTanks_Backend.Controllers.Dtos;

public record RegisterRequest(string Username, string Password, string Email);

public record LoginRequest(string Username, string Password);

public record AuthResponse(int PlayerId, string Token);

public record ErrorResponse(string Message);
