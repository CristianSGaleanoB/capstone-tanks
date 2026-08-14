namespace BattleTanks_Backend.Domain;

public enum GameSessionStatus
{
    Waiting,
    InProgress
}

public class GameSession
{
    public int Id { get; set; }
    public string MapName { get; set; } = "map-1";
    public GameSessionStatus Status { get; set; } = GameSessionStatus.Waiting;
    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;
    public DateTime? EmptySince { get; set; } = DateTime.UtcNow;
    public const int MaxPlayers = 4;

    public List<RoomPlayer> Players { get; set; } = new();
}
