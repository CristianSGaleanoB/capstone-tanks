using System.Security.Cryptography;
using System.Text;
using BattleTanks_Backend.Application;
using BattleTanks_Backend.Domain;

namespace BattleTanks_Backend.Infrastructure;

public class TokenService : ITokenService
{
    private readonly byte[] _secret;

    public TokenService(IConfiguration configuration)
    {
        var secret = configuration["Auth:TokenSecret"] ?? "dev-secret-change-me";
        _secret = Encoding.UTF8.GetBytes(secret);
    }

    public string GenerateToken(Player player)
    {
        var expiresAt = DateTimeOffset.UtcNow.AddHours(8).ToUnixTimeSeconds();
        var payload = $"{player.Id}|{player.Username}|{expiresAt}";
        var payloadBytes = Encoding.UTF8.GetBytes(payload);
        var payloadBase64 = Convert.ToBase64String(payloadBytes);

        using var hmac = new HMACSHA256(_secret);
        var signature = hmac.ComputeHash(payloadBytes);
        var signatureBase64 = Convert.ToBase64String(signature);

        return $"{payloadBase64}.{signatureBase64}";
    }

    public int? ValidatePlayerToken(string token)
    {
        var parts = token.Split('.');
        if (parts.Length != 2) return null;

        try
        {
            var payloadBytes = Convert.FromBase64String(parts[0]);
            var signature = Convert.FromBase64String(parts[1]);

            using var hmac = new HMACSHA256(_secret);
            var expectedSignature = hmac.ComputeHash(payloadBytes);
            if (!CryptographicOperations.FixedTimeEquals(signature, expectedSignature))
            {
                return null;
            }

            var payload = Encoding.UTF8.GetString(payloadBytes);
            var segments = payload.Split('|');
            if (segments.Length != 3) return null;

            var playerId = int.Parse(segments[0]);
            var expiresAt = long.Parse(segments[2]);
            if (DateTimeOffset.UtcNow.ToUnixTimeSeconds() > expiresAt) return null;

            return playerId;
        }
        catch
        {
            return null;
        }
    }
}
