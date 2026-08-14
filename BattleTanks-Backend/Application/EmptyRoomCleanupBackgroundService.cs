namespace BattleTanks_Backend.Application;

public sealed class EmptyRoomCleanupBackgroundService(IServiceScopeFactory scopeFactory)
    : BackgroundService
{
    private static readonly TimeSpan CleanupInterval = TimeSpan.FromMinutes(1);

    protected override async Task ExecuteAsync(CancellationToken stoppingToken)
    {
        using var timer = new PeriodicTimer(CleanupInterval);

        while (await timer.WaitForNextTickAsync(stoppingToken))
        {
            using var scope = scopeFactory.CreateScope();
            var roomService = scope.ServiceProvider.GetRequiredService<RoomService>();
            await roomService.DeleteExpiredEmptyRoomsAsync();
        }
    }
}
