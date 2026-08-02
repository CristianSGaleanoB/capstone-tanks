namespace BattleTanks_Backend.Domain;

public class Score
{
    public int Id { get; set; }
    public int PlayerId { get; set; }
    public Player? Player { get; set; }
    public int Points { get; set; }
    public DateTime RecordedAt { get; set; } = DateTime.UtcNow;
}
