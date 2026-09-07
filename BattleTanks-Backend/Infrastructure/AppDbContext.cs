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
        modelBuilder.Entity<Player>().HasIndex(p => p.KeycloakId).IsUnique();
        modelBuilder.Entity<Player>().HasIndex(p => p.Id);
        modelBuilder.Entity<Player>().HasIndex(p => p.Username).IsUnique();

        modelBuilder.Entity<GameSession>().HasIndex(gs => gs.Id);
        modelBuilder.Entity<GameSession>()
            .HasIndex(gs => gs.Status)
            .HasFilter($"\"{nameof(GameSession.Status)}\" = {(int)GameSessionStatus.InProgress}");

        modelBuilder.Entity<Score>()
            .HasIndex(s => new { s.Points })
            .IsDescending();
        modelBuilder.Entity<Score>().HasIndex(s => s.PlayerId);
        modelBuilder.Entity<Score>().HasIndex(s => s.RecordedAt);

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
            .IsUnique();

        modelBuilder.Entity<Score>()
            .HasOne(s => s.Player)
            .WithMany()
            .HasForeignKey(s => s.PlayerId);
    }
}
