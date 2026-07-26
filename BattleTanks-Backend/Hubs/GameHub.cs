using Microsoft.AspNetCore.SignalR;

namespace BattleTanks_Backend.Hubs;

public class GameHub : Hub
{
    private static List<string> ConnectedPlayers = new();
    private static Dictionary<string, string> ConnectionToPlayer = new();

    public async Task JoinGame(string playerName)
    {
        ConnectionToPlayer[Context.ConnectionId] = playerName;
        ConnectedPlayers.Add(playerName);
        await Groups.AddToGroupAsync(Context.ConnectionId, "GameRoom");
        await Clients.Caller.SendAsync("PlayerList", ConnectedPlayers);
        await Clients.Group("GameRoom").SendAsync("PlayerJoined", playerName);
    }

    public async Task Move(string playerName, string direction)
    {
        await Clients.Group("GameRoom").SendAsync("PlayerMoved", playerName, direction);
    }

    public async Task Shoot(string playerName)
    {
        await Clients.Group("GameRoom").SendAsync("PlayerShot", playerName);
    }

    public async Task SpawnBullet(string bulletId, string ownerPlayerName, int x, int y, string direction)
    {
        await Clients.OthersInGroup("GameRoom").SendAsync("BulletSpawned", bulletId, ownerPlayerName, x, y, direction);
    }

    public async Task MoveBullet(string bulletId, int x, int y)
    {
        await Clients.OthersInGroup("GameRoom").SendAsync("BulletMoved", bulletId, x, y);
    }

    public async Task RemoveBullet(string bulletId)
    {
        await Clients.OthersInGroup("GameRoom").SendAsync("BulletRemoved", bulletId);
    }

    public async Task DestroyBlock(int x, int y)
    {
        await Clients.OthersInGroup("GameRoom").SendAsync("BlockDestroyed", x, y);
    }

    public async Task TankHit(string playerName, int amount)
    {
        await Clients.OthersInGroup("GameRoom").SendAsync("TankHit", playerName, amount);
    }

    public async Task UpdateScore(string playerName, int points)
    {
        await Clients.OthersInGroup("GameRoom").SendAsync("ScoreUpdated", playerName, points);
    }

    public async Task UseAmmo(string playerName)
    {
        await Clients.OthersInGroup("GameRoom").SendAsync("AmmoUsed", playerName);
    }

    public async Task SendMessage(string playerName, string message)
    {
        await Clients.Group("GameRoom").SendAsync("PlayerMessage", playerName, message);
    }

    public override async Task OnDisconnectedAsync(Exception? exception)
    {
        if (ConnectionToPlayer.TryGetValue(Context.ConnectionId, out var playerName))
        {
            ConnectionToPlayer.Remove(Context.ConnectionId);
            ConnectedPlayers.Remove(playerName);

            await Clients.Group("GameRoom").SendAsync("PlayerLeft", playerName);
        }

        await base.OnDisconnectedAsync(exception);
    }
}


