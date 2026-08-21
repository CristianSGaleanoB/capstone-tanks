using BattleTanks_Backend.Domain;
using Microsoft.EntityFrameworkCore;

namespace BattleTanks_Backend.Infrastructure;

public class AppDbContext : DbContext
{
    public AppDbContext(DbContextOptions<AppDbContext> options) : base(options)
    {
    }

    public DbSet<Player> Players => Set<Player>();
    public DbSet<GameSession> GameSessions => Set<GameSession>();
    public DbSet<RoomPlayer> RoomPlayers => Set<RoomPlayer>();
    public DbSet<Score> Scores => Set<Score>();

    protected override void OnModelCreating(ModelBuilder modelBuilder)
    {
        // Player indices
        modelBuilder.Entity<Player>().HasIndex(p => p.KeycloakId).IsUnique();
        modelBuilder.Entity<Player>().HasIndex(p => p.Id); // PK lookup
        modelBuilder.Entity<Player>().HasIndex(p => p.Username).IsUnique(); // Login

        // GameSession indices
        modelBuilder.Entity<GameSession>().HasIndex(gs => gs.Id); // PK lookup
        modelBuilder.Entity<GameSession>()
            .HasIndex(gs => gs.Status)
            .HasFilter($"\"{nameof(GameSession.Status)}\" = '{nameof(GameSessionStatus.InProgress)}'"); // Partial index

        // Score indices - Critical for ranking queries
        modelBuilder.Entity<Score>()
            .HasIndex(s => new { s.Points })
            .IsDescending(); // B-tree DESC for ranking
        modelBuilder.Entity<Score>().HasIndex(s => s.PlayerId); // Lookup by player
        modelBuilder.Entity<Score>().HasIndex(s => s.RecordedAt); // Temporal queries

        // RoomPlayer indices
        modelBuilder.Entity<RoomPlayer>()
            .HasOne(rp => rp.GameSession)
            .WithMany(gs => gs.Players)
            .HasForeignKey(rp => rp.GameSessionId);

        modelBuilder.Entity<RoomPlayer>()
            .HasOne(rp => rp.Player)
            .WithMany()
            .HasForeignKey(rp => rp.PlayerId);

        modelBuilder.Entity<RoomPlayer>()
            .HasIndex(rp => new { rp.GameSessionId, rp.PlayerId })
            .IsUnique(); // Prevent duplicate player in same session

        // Score foreign key
        modelBuilder.Entity<Score>()
            .HasOne(s => s.Player)
            .WithMany()
            .HasForeignKey(s => s.PlayerId);
    }
}
