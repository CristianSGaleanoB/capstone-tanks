namespace BattleTanksMinimalAPI.Domain;

public class Player
{
    public int Id { get; set; }
    public string Username { get; set; } = string.Empty;
    public string Email { get; set; } = string.Empty;
    public string PasswordHash { get; set; } = string.Empty;
    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;

    public ICollection<RoomPlayer> RoomPlayers { get; set; } = new List<RoomPlayer>();
}
