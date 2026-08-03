using BattleTanks_Backend.Hubs;
using Microsoft.AspNetCore.SignalR;

namespace BattleTanks_Backend.Application;

public class GameLoopBackgroundService(IGameRoomService gameRoomService, IHubContext<GameHub> hubContext) : BackgroundService
{
    private static readonly TimeSpan BulletTickInterval = TimeSpan.FromMilliseconds(150);
    private static readonly TimeSpan AmmoRegenInterval = TimeSpan.FromSeconds(2);

    protected override Task ExecuteAsync(CancellationToken stoppingToken) =>
        Task.WhenAll(RunBulletLoop(stoppingToken), RunAmmoRegenLoop(stoppingToken));

    private async Task RunBulletLoop(CancellationToken stoppingToken)
    {
        using var timer = new PeriodicTimer(BulletTickInterval);
        while (await timer.WaitForNextTickAsync(stoppingToken))
        {
            foreach (var roomId in gameRoomService.GetActiveRoomIds())
            {
                foreach (var result in gameRoomService.AdvanceBullets(roomId))
                {
                    await BroadcastBulletTick(roomId, result);
                }
            }
        }
    }

    private async Task RunAmmoRegenLoop(CancellationToken stoppingToken)
    {
        using var timer = new PeriodicTimer(AmmoRegenInterval);
        while (await timer.WaitForNextTickAsync(stoppingToken))
        {
            foreach (var roomId in gameRoomService.GetActiveRoomIds())
            {
                var group = hubContext.Clients.Group(GameHub.RoomGroupName(roomId));
                foreach (var result in gameRoomService.RegenAmmo(roomId))
                {
                    await group.SendCoreAsync("AmmoUpdated", [result.PlayerName, result.Ammo]);
                }
            }
        }
    }

    private async Task BroadcastBulletTick(int roomId, BulletTickResult result)
    {
        var group = hubContext.Clients.Group(GameHub.RoomGroupName(roomId));

        switch (result.Outcome)
        {
            case BulletOutcome.Moved:
                await group.SendCoreAsync("BulletMoved", [result.BulletId, result.X, result.Y]);
                break;

            case BulletOutcome.OutOfBounds:
                await group.SendCoreAsync("BulletDestroyed", [result.BulletId, "out-of-bounds"]);
                break;

            case BulletOutcome.HitWall:
                await group.SendCoreAsync("BulletDestroyed", [result.BulletId, "wall"]);
                if (result.WallDestroyed)
                {
                    await group.SendCoreAsync("BlockDestroyed", [result.X, result.Y]);
                    if (result.ShooterScore is { } score)
                    {
                        await group.SendCoreAsync("ScoreUpdated", [result.OwnerPlayerName, score]);
                    }
                }
                break;

            case BulletOutcome.HitTank:
                await group.SendCoreAsync("BulletDestroyed", [result.BulletId, "tank"]);
                if (result.HitPlayerName is not null)
                {
                    await group.SendCoreAsync("TankHit", [result.HitPlayerName, result.HitPlayerHealth]);
                }
                if (result.ShooterScore is { } killScore)
                {
                    await group.SendCoreAsync("ScoreUpdated", [result.OwnerPlayerName, killScore]);
                }
                break;
        }
    }
}
