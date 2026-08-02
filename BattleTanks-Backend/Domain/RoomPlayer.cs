namespace BattleTanks_Backend.Domain;

public class RoomPlayer
{
    public int Id { get; set; }
    public int GameSessionId { get; set; }
    public GameSession? GameSession { get; set; }
    public int PlayerId { get; set; }
    public Player? Player { get; set; }
    public DateTime JoinedAt { get; set; } = DateTime.UtcNow;
}
