namespace BattleTanksMinimalAPI.Domain;

public class RoomPlayer
{
    public int Id { get; set; }
    public int RoomId { get; set; }
    public Room Room { get; set; } = null!;
    public int PlayerId { get; set; }
    public Player Player { get; set; } = null!;
    public DateTime JoinedAt { get; set; } = DateTime.UtcNow;
}
