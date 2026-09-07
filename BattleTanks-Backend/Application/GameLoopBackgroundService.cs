using BattleTanks_Backend.Hubs;
using Microsoft.AspNetCore.SignalR;

namespace BattleTanks_Backend.Application;

public class GameLoopBackgroundService(
    IGameRoomService gameRoomService,
    IHubContext<GameHub> hubContext,
    IGameEventPublisher gameEventPublisher,
    IServiceScopeFactory scopeFactory) : BackgroundService
{
    private static readonly TimeSpan BulletTickInterval = TimeSpan.FromMilliseconds(150);
    private static readonly TimeSpan AmmoRegenInterval = TimeSpan.FromSeconds(2);
    private static readonly TimeSpan PowerUpTickInterval = TimeSpan.FromMilliseconds(150);
    private static readonly TimeSpan PowerUpSpawnInterval = TimeSpan.FromSeconds(8);

    protected override Task ExecuteAsync(CancellationToken stoppingToken) =>
        Task.WhenAll(
            RunBulletLoop(stoppingToken),
            RunAmmoRegenLoop(stoppingToken),
            RunPowerUpSpawnLoop(stoppingToken),
            RunPowerUpTickLoop(stoppingToken));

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

    private async Task RunPowerUpSpawnLoop(CancellationToken stoppingToken)
    {
        using var timer = new PeriodicTimer(PowerUpSpawnInterval);
        while (await timer.WaitForNextTickAsync(stoppingToken))
        {
            foreach (var roomId in gameRoomService.GetActiveRoomIds())
            {
                var powerUp = gameRoomService.TrySpawnPowerUp(roomId);
                if (powerUp is null)
                {
                    continue;
                }

                var group = hubContext.Clients.Group(GameHub.RoomGroupName(roomId));
                await group.SendCoreAsync("PowerUpSpawned", [powerUp.Id, powerUp.Type, powerUp.X, powerUp.Y]);
                gameEventPublisher.Publish(GameMqttEvent.Spawned(roomId, powerUp));
            }
        }
    }

    private async Task RunPowerUpTickLoop(CancellationToken stoppingToken)
    {
        using var timer = new PeriodicTimer(PowerUpTickInterval);
        while (await timer.WaitForNextTickAsync(stoppingToken))
        {
            foreach (var roomId in gameRoomService.GetActiveRoomIds())
            {
                var group = hubContext.Clients.Group(GameHub.RoomGroupName(roomId));
                foreach (var result in gameRoomService.AdvancePowerUps(roomId))
                {
                    switch (result.Outcome)
                    {
                        case PowerUpTickOutcome.Collected:
                            await group.SendCoreAsync("PowerUpCollected", [result.PowerUpId, result.PlayerName, result.Type]);
                            gameEventPublisher.Publish(GameMqttEvent.Collected(roomId, result));
                            break;

                        case PowerUpTickOutcome.Expired:
                            await group.SendCoreAsync("PowerUpEffectEnded", [result.PlayerName, result.Type]);
                            gameEventPublisher.Publish(GameMqttEvent.EffectEnded(roomId, result));
                            break;
                    }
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
                if (result.HitPlayerName is not null && result.HitPlayerHealth is not null)
                {
                    gameEventPublisher.Publish(GameMqttEvent.TankHit(roomId, result));
                }
                if (result.GameOverWinnerPlayerName is { } winnerPlayerName && result.FinalScores is not null)
                {
                    await group.SendCoreAsync("GameOver", [winnerPlayerName, result.FinalScores]);
                    await FinishMatchAsync(roomId, winnerPlayerName, result.FinalScores);
                }
                break;
        }
    }

    private async Task FinishMatchAsync(int roomId, string winnerPlayerName, IReadOnlyList<PlayerScore> finalScores)
    {
        using var scope = scopeFactory.CreateScope();
        var matchResultService = scope.ServiceProvider.GetRequiredService<IMatchResultService>();
        await matchResultService.RecordMatchResultAsync(winnerPlayerName, finalScores);

        var roomService = scope.ServiceProvider.GetRequiredService<RoomService>();
        await roomService.CloseRoomAsync(roomId);
        gameRoomService.CloseRoom(roomId);
    }
}
