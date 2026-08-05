namespace BattleTanksMinimalAPI.Domain;

public class Room
{
    public int Id { get; set; }
    public string Name { get; set; } = string.Empty;
    public int MaxPlayers { get; set; }
    public RoomStatus Status { get; set; } = RoomStatus.Waiting;
    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;

    public ICollection<RoomPlayer> RoomPlayers { get; set; } = new List<RoomPlayer>();
}
