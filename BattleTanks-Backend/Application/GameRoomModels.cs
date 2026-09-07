using System.Text.Json.Serialization;

namespace BattleTanks_Backend.Application;

public enum CellType { Empty = 0, Wall = 1, Destructible = 2 }

public enum BulletOutcome { Moved, HitWall, HitTank, OutOfBounds }

[JsonConverter(typeof(JsonStringEnumConverter))]
public enum PowerUpType { AmmoBoost, HealthRegen, Invulnerability }

public enum PowerUpTickOutcome { Collected, Expired }

public class TankState
{
    public const int MaxHealth = 5;
    public const int MaxAmmo = 3;

    public required string PlayerName { get; init; }
    public int X { get; set; }
    public int Y { get; set; }
    public string Direction { get; set; } = "up";
    public int Health { get; set; } = MaxHealth;
    public int Ammo { get; set; } = MaxAmmo;
    public int Score { get; set; }
    public DateTime? AmmoBoostExpiresAt { get; set; }
    public DateTime? InvulnerabilityExpiresAt { get; set; }
}

public class PowerUpState
{
    public static readonly TimeSpan AmmoBoostDuration = TimeSpan.FromSeconds(10);
    public static readonly TimeSpan InvulnerabilityDuration = TimeSpan.FromSeconds(8);

    public required string Id { get; init; }
    public required PowerUpType Type { get; init; }
    public int X { get; set; }
    public int Y { get; set; }
    public DateTime SpawnedAt { get; set; }
}

public class BulletState
{
    public required string Id { get; init; }
    public required string OwnerPlayerName { get; init; }
    public int X { get; set; }
    public int Y { get; set; }
    public required string Direction { get; init; }
}

public record MoveResult(bool Accepted, int X, int Y, string Direction);

public record BulletSpawnResult(BulletState Bullet, int RemainingAmmo);

public record PlayerScore(string PlayerName, int Score);

public record BulletTickResult(
    string BulletId,
    BulletOutcome Outcome,
    int X,
    int Y,
    string OwnerPlayerName,
    bool WallDestroyed = false,
    string? HitPlayerName = null,
    int? HitPlayerHealth = null,
    int? ShooterScore = null,
    string? GameOverWinnerPlayerName = null,
    IReadOnlyList<PlayerScore>? FinalScores = null
);

public record AmmoRegenResult(string PlayerName, int Ammo);

public record BlockPosition(int X, int Y);

public record PowerUpTickResult(
    PowerUpTickOutcome Outcome,
    string PlayerName,
    PowerUpType Type,
    string? PowerUpId = null
);
