namespace BattleTanks_Backend.Application;

public class AuthResult
{
    public bool Success { get; init; }
    public string? ErrorMessage { get; init; }
    public string? Token { get; init; }
    public int? PlayerId { get; init; }

    public static AuthResult Ok(string token, int playerId) =>
        new() { Success = true, Token = token, PlayerId = playerId };

    public static AuthResult Fail(string errorMessage) =>
        new() { Success = false, ErrorMessage = errorMessage };
}
