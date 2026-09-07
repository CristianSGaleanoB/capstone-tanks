using System.Collections.Concurrent;

namespace BattleTanks_Backend.Application;

public class GameRoomService : IGameRoomService
{
    private static readonly (int X, int Y)[] SpawnPoints =
    [
        (1, 1), (18, 1), (1, 13), (18, 13)
    ];

    private static readonly (int X, int Y)[] DestructibleBlockPositions =
    [
        (3, 3), (3, 11), (16, 3), (16, 11), (10, 7)
    ];

    private const int Cols = 20;
    private const int Rows = 15;
    private const int MaxActivePowerUps = 3;
    private const int MaxSpawnAttempts = 20;

    private static readonly PowerUpType[] PowerUpTypes = Enum.GetValues<PowerUpType>();

    private readonly ConcurrentDictionary<int, RoomState> _rooms = new();
    private readonly object _lock = new();
    private readonly Random _random = new();

    public TankState JoinRoom(int roomId, string playerName)
    {
        lock (_lock)
        {
            var room = _rooms.GetOrAdd(roomId, _ => new RoomState(BuildMap()));

            if (room.Tanks.TryGetValue(playerName, out var existing))
            {
                return existing;
            }

            var (x, y) = SpawnPoints[room.Tanks.Count % SpawnPoints.Length];
            var tank = new TankState { PlayerName = playerName, X = x, Y = y };
            room.Tanks[playerName] = tank;
            return tank;
        }
    }

    public void LeaveRoom(int roomId, string playerName)
    {
        lock (_lock)
        {
            if (!_rooms.TryGetValue(roomId, out var room))
            {
                return;
            }

            room.Tanks.Remove(playerName);
            room.Bullets.RemoveAll(b => b.OwnerPlayerName == playerName);
            room.Finished = false;

            if (room.Tanks.Count == 0)
            {
                _rooms.TryRemove(roomId, out _);
            }
        }
    }

    public void CloseRoom(int roomId)
    {
        lock (_lock)
        {
            _rooms.TryRemove(roomId, out _);
        }
    }

    public MoveResult TryMoveTank(int roomId, string playerName, string direction)
    {
        lock (_lock)
        {
            if (!_rooms.TryGetValue(roomId, out var room) || !room.Tanks.TryGetValue(playerName, out var tank))
            {
                return new MoveResult(false, 0, 0, direction);
            }

            var (dx, dy) = DirectionVector(direction);
            var nx = tank.X + dx;
            var ny = tank.Y + dy;

            var occupied = room.Tanks.Values.Any(t => t.PlayerName != playerName && t.X == nx && t.Y == ny);
            if (!IsWalkable(room, nx, ny) || occupied)
            {
                return new MoveResult(false, tank.X, tank.Y, tank.Direction);
            }

            tank.X = nx;
            tank.Y = ny;
            tank.Direction = direction;
            return new MoveResult(true, nx, ny, direction);
        }
    }

    public BulletSpawnResult? TrySpawnBullet(int roomId, string playerName)
    {
        lock (_lock)
        {
            if (!_rooms.TryGetValue(roomId, out var room) || !room.Tanks.TryGetValue(playerName, out var tank))
            {
                return null;
            }

            var ammoBoostActive = tank.AmmoBoostExpiresAt is { } ammoExpiry && ammoExpiry > DateTime.UtcNow;

            if (!ammoBoostActive && tank.Ammo <= 0)
            {
                return null;
            }

            if (!ammoBoostActive)
            {
                tank.Ammo--;
            }

            var bullet = new BulletState
            {
                Id = Guid.NewGuid().ToString(),
                OwnerPlayerName = playerName,
                X = tank.X,
                Y = tank.Y,
                Direction = tank.Direction,
            };

            room.Bullets.Add(bullet);
            return new BulletSpawnResult(bullet, tank.Ammo);
        }
    }

    public IReadOnlyList<BulletTickResult> AdvanceBullets(int roomId)
    {
        lock (_lock)
        {
            if (!_rooms.TryGetValue(roomId, out var room) || room.Bullets.Count == 0)
            {
                return [];
            }

            var results = new List<BulletTickResult>();

            foreach (var bullet in room.Bullets.ToList())
            {
                var (dx, dy) = DirectionVector(bullet.Direction);
                var nx = bullet.X + dx;
                var ny = bullet.Y + dy;

                if (!InBounds(nx, ny))
                {
                    room.Bullets.Remove(bullet);
                    results.Add(new BulletTickResult(bullet.Id, BulletOutcome.OutOfBounds, nx, ny, bullet.OwnerPlayerName));
                    continue;
                }

                var cell = room.Map[ny][nx];

                if (cell == CellType.Wall)
                {
                    room.Bullets.Remove(bullet);
                    results.Add(new BulletTickResult(bullet.Id, BulletOutcome.HitWall, nx, ny, bullet.OwnerPlayerName));
                    continue;
                }

                if (cell == CellType.Destructible)
                {
                    room.Map[ny][nx] = CellType.Empty;
                    room.Bullets.Remove(bullet);

                    int? shooterScore = null;
                    if (room.Tanks.TryGetValue(bullet.OwnerPlayerName, out var shooter))
                    {
                        shooter.Score += 10;
                        shooterScore = shooter.Score;
                    }

                    results.Add(new BulletTickResult(
                        bullet.Id, BulletOutcome.HitWall, nx, ny, bullet.OwnerPlayerName,
                        WallDestroyed: true, ShooterScore: shooterScore));
                    continue;
                }

                var hitTank = room.Tanks.Values.FirstOrDefault(t => t.X == nx && t.Y == ny && t.PlayerName != bullet.OwnerPlayerName);
                if (hitTank is not null)
                {
                    room.Bullets.Remove(bullet);

                    var invulnerable = hitTank.InvulnerabilityExpiresAt is { } invExpiry && invExpiry > DateTime.UtcNow;
                    if (invulnerable)
                    {
                        results.Add(new BulletTickResult(bullet.Id, BulletOutcome.HitTank, nx, ny, bullet.OwnerPlayerName));
                        continue;
                    }

                    hitTank.Health = Math.Max(0, hitTank.Health - 1);

                    int? shooterScore = null;
                    if (hitTank.Health <= 0 && room.Tanks.TryGetValue(bullet.OwnerPlayerName, out var shooter))
                    {
                        shooter.Score += 50;
                        shooterScore = shooter.Score;
                    }

                    string? gameOverWinner = null;
                    IReadOnlyList<PlayerScore>? finalScores = null;

                    if (!room.Finished && room.Tanks.Count >= 2)
                    {
                        var aliveTanks = room.Tanks.Values.Where(t => t.Health > 0).ToList();
                        if (aliveTanks.Count == 1)
                        {
                            room.Finished = true;
                            gameOverWinner = aliveTanks[0].PlayerName;
                            finalScores = room.Tanks.Values
                                .Select(t => new PlayerScore(t.PlayerName, t.Score))
                                .ToList();
                        }
                    }

                    results.Add(new BulletTickResult(
                        bullet.Id, BulletOutcome.HitTank, nx, ny, bullet.OwnerPlayerName,
                        HitPlayerName: hitTank.PlayerName, HitPlayerHealth: hitTank.Health, ShooterScore: shooterScore,
                        GameOverWinnerPlayerName: gameOverWinner, FinalScores: finalScores));
                    continue;
                }

                bullet.X = nx;
                bullet.Y = ny;
                results.Add(new BulletTickResult(bullet.Id, BulletOutcome.Moved, nx, ny, bullet.OwnerPlayerName));
            }

            return results;
        }
    }

    public IReadOnlyList<AmmoRegenResult> RegenAmmo(int roomId)
    {
        lock (_lock)
        {
            if (!_rooms.TryGetValue(roomId, out var room))
            {
                return [];
            }

            var results = new List<AmmoRegenResult>();
            foreach (var tank in room.Tanks.Values)
            {
                if (tank.Ammo >= TankState.MaxAmmo)
                {
                    continue;
                }

                tank.Ammo++;
                results.Add(new AmmoRegenResult(tank.PlayerName, tank.Ammo));
            }

            return results;
        }
    }

    public IReadOnlyCollection<int> GetActiveRoomIds() => _rooms.Keys.ToList();

    public IReadOnlyList<TankState> GetTanks(int roomId)
    {
        lock (_lock)
        {
            return _rooms.TryGetValue(roomId, out var room) ? room.Tanks.Values.ToList() : [];
        }
    }

    public IReadOnlyList<BlockPosition> GetDestroyedBlocks(int roomId)
    {
        lock (_lock)
        {
            if (!_rooms.TryGetValue(roomId, out var room))
            {
                return [];
            }

            return DestructibleBlockPositions
                .Where(p => room.Map[p.Y][p.X] == CellType.Empty)
                .Select(p => new BlockPosition(p.X, p.Y))
                .ToList();
        }
    }

    public PowerUpState? TrySpawnPowerUp(int roomId)
    {
        lock (_lock)
        {
            if (!_rooms.TryGetValue(roomId, out var room) || room.Tanks.Count == 0)
            {
                return null;
            }

            if (room.PowerUps.Count >= MaxActivePowerUps)
            {
                return null;
            }

            var position = FindOpenPosition(room);
            if (position is null)
            {
                return null;
            }

            var powerUp = new PowerUpState
            {
                Id = Guid.NewGuid().ToString(),
                Type = PowerUpTypes[_random.Next(PowerUpTypes.Length)],
                X = position.Value.X,
                Y = position.Value.Y,
                SpawnedAt = DateTime.UtcNow,
            };

            room.PowerUps.Add(powerUp);
            return powerUp;
        }
    }

    public IReadOnlyList<PowerUpTickResult> AdvancePowerUps(int roomId)
    {
        lock (_lock)
        {
            if (!_rooms.TryGetValue(roomId, out var room))
            {
                return [];
            }

            var now = DateTime.UtcNow;
            var results = new List<PowerUpTickResult>();

            foreach (var powerUp in room.PowerUps.ToList())
            {
                var tank = room.Tanks.Values.FirstOrDefault(t => t.X == powerUp.X && t.Y == powerUp.Y);
                if (tank is null)
                {
                    continue;
                }

                room.PowerUps.Remove(powerUp);
                ApplyPowerUpEffect(tank, powerUp.Type, now);
                results.Add(new PowerUpTickResult(PowerUpTickOutcome.Collected, tank.PlayerName, powerUp.Type, powerUp.Id));
            }

            foreach (var tank in room.Tanks.Values)
            {
                if (tank.AmmoBoostExpiresAt is { } ammoExpiry && ammoExpiry <= now)
                {
                    tank.AmmoBoostExpiresAt = null;
                    results.Add(new PowerUpTickResult(PowerUpTickOutcome.Expired, tank.PlayerName, PowerUpType.AmmoBoost));
                }

                if (tank.InvulnerabilityExpiresAt is { } invExpiry && invExpiry <= now)
                {
                    tank.InvulnerabilityExpiresAt = null;
                    results.Add(new PowerUpTickResult(PowerUpTickOutcome.Expired, tank.PlayerName, PowerUpType.Invulnerability));
                }
            }

            return results;
        }
    }

    public IReadOnlyList<PowerUpState> GetPowerUps(int roomId)
    {
        lock (_lock)
        {
            return _rooms.TryGetValue(roomId, out var room) ? room.PowerUps.ToList() : [];
        }
    }

    private static void ApplyPowerUpEffect(TankState tank, PowerUpType type, DateTime now)
    {
        switch (type)
        {
            case PowerUpType.AmmoBoost:
                tank.AmmoBoostExpiresAt = now + PowerUpState.AmmoBoostDuration;
                break;

            case PowerUpType.HealthRegen:
                tank.Health = TankState.MaxHealth;
                break;

            case PowerUpType.Invulnerability:
                tank.InvulnerabilityExpiresAt = now + PowerUpState.InvulnerabilityDuration;
                break;
        }
    }

    private (int X, int Y)? FindOpenPosition(RoomState room)
    {
        for (var attempt = 0; attempt < MaxSpawnAttempts; attempt++)
        {
            var x = _random.Next(1, Cols - 1);
            var y = _random.Next(1, Rows - 1);

            if (room.Map[y][x] != CellType.Empty)
            {
                continue;
            }

            if (room.Tanks.Values.Any(t => t.X == x && t.Y == y))
            {
                continue;
            }

            if (room.PowerUps.Any(p => p.X == x && p.Y == y))
            {
                continue;
            }

            return (x, y);
        }

        return null;
    }

    private static CellType[][] BuildMap()
    {
        var cells = new CellType[Rows][];

        for (var y = 0; y < Rows; y++)
        {
            cells[y] = new CellType[Cols];
            for (var x = 0; x < Cols; x++)
            {
                var isBorder = x == 0 || y == 0 || x == Cols - 1 || y == Rows - 1;
                cells[y][x] = isBorder ? CellType.Wall : CellType.Empty;
            }
        }

        foreach (var (x, y) in DestructibleBlockPositions)
        {
            cells[y][x] = CellType.Destructible;
        }

        return cells;
    }

    private static bool InBounds(int x, int y) => y >= 0 && y < Rows && x >= 0 && x < Cols;

    private static bool IsWalkable(RoomState room, int x, int y) =>
        InBounds(x, y) && room.Map[y][x] == CellType.Empty;

    private static (int Dx, int Dy) DirectionVector(string direction) => direction switch
    {
        "up" => (0, -1),
        "down" => (0, 1),
        "left" => (-1, 0),
        "right" => (1, 0),
        _ => (0, 0),
    };

    private class RoomState(CellType[][] map)
    {
        public CellType[][] Map { get; } = map;
        public Dictionary<string, TankState> Tanks { get; } = new();
        public List<BulletState> Bullets { get; } = [];
        public List<PowerUpState> PowerUps { get; } = [];
        public bool Finished { get; set; }
    }
}
