using BattleTanksMinimalAPI.Domain;
using Microsoft.EntityFrameworkCore;

namespace BattleTanksMinimalAPI.Data;

public class AppDbContext(DbContextOptions<AppDbContext> options) : DbContext(options)
{
    public DbSet<Player> Players => Set<Player>();
    public DbSet<Room> Rooms => Set<Room>();
    public DbSet<RoomPlayer> RoomPlayers => Set<RoomPlayer>();

    protected override void OnModelCreating(ModelBuilder modelBuilder)
    {
        modelBuilder.Entity<Player>()
            .HasIndex(p => p.Username)
            .IsUnique();

        modelBuilder.Entity<Player>()
            .HasIndex(p => p.Email)
            .IsUnique();

        modelBuilder.Entity<RoomPlayer>()
            .HasIndex(rp => new { rp.RoomId, rp.PlayerId })
            .IsUnique();

        modelBuilder.Entity<RoomPlayer>()
            .HasOne(rp => rp.Room)
            .WithMany(r => r.RoomPlayers)
            .HasForeignKey(rp => rp.RoomId);

        modelBuilder.Entity<RoomPlayer>()
            .HasOne(rp => rp.Player)
            .WithMany(p => p.RoomPlayers)
            .HasForeignKey(rp => rp.PlayerId);
    }
}
