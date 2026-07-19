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


