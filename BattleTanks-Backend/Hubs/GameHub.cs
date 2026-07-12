using Microsoft.AspNetCore.SignalR;

namespace BattleTanks_Backend.Hubs;

public class GameHub : Hub
{
    public async Task JoinGame(string playerName)
    {
        await Groups.AddToGroupAsync(Context.ConnectionId, "GameRoom");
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
}
