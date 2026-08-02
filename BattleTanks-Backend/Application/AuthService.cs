using BattleTanks_Backend.Domain;

namespace BattleTanks_Backend.Application;

public class AuthService
{
    private readonly IPlayerRepository _playerRepository;
    private readonly ITokenService _tokenService;

    public AuthService(IPlayerRepository playerRepository, ITokenService tokenService)
    {
        _playerRepository = playerRepository;
        _tokenService = tokenService;
    }

    public async Task<AuthResult> RegisterAsync(string username, string password, string email)
    {
        var existing = await _playerRepository.GetByUsernameAsync(username);
        if (existing is not null)
        {
            return AuthResult.Fail("El usuario ya existe");
        }

        var player = new Player
        {
            Username = username,
            PasswordHash = BCrypt.Net.BCrypt.HashPassword(password),
            Email = email,
        };

        await _playerRepository.AddAsync(player);
        await _playerRepository.SaveChangesAsync();

        var token = _tokenService.GenerateToken(player);
        return AuthResult.Ok(token, player.Id);
    }

    public async Task<AuthResult> LoginAsync(string username, string password)
    {
        var player = await _playerRepository.GetByUsernameAsync(username);
        if (player is null || !BCrypt.Net.BCrypt.Verify(password, player.PasswordHash))
        {
            return AuthResult.Fail("Usuario o contraseña incorrectos");
        }

        var token = _tokenService.GenerateToken(player);
        return AuthResult.Ok(token, player.Id);
    }
}
