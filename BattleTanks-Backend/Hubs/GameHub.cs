using System.Collections.Concurrent;
using Microsoft.AspNetCore.SignalR;

namespace BattleTanks_Backend.Hubs;

public class GameHub : Hub
{
    private static readonly ConcurrentDictionary<string, string> ConnectionToPlayer = new();
    private static readonly ConcurrentDictionary<string, string> ConnectionToRoomGroup = new();

    private static string RoomGroup(int roomId) => $"room-{roomId}";

    public async Task<bool> JoinGame(string playerName, int roomId)
    {
        var roomGroup = RoomGroup(roomId);

        if (PlayersInRoom(roomGroup).Contains(playerName))
        {
            return false;
        }

        ConnectionToPlayer[Context.ConnectionId] = playerName;
        ConnectionToRoomGroup[Context.ConnectionId] = roomGroup;

        await Groups.AddToGroupAsync(Context.ConnectionId, roomGroup);

        var playersInRoom = PlayersInRoom(roomGroup);
        await Clients.Caller.SendAsync("PlayerList", playersInRoom);
        await Clients.Group(roomGroup).SendAsync("PlayerJoined", playerName);

        return true;
    }

    public async Task Move(string playerName, string direction)
    {
        await BroadcastToMyRoom("PlayerMoved", playerName, direction);
    }

    public async Task Shoot(string playerName)
    {
        await BroadcastToMyRoom("PlayerShot", playerName);
    }

    public async Task SpawnBullet(string bulletId, string ownerPlayerName, int x, int y, string direction)
    {
        await BroadcastToOthersInMyRoom("BulletSpawned", bulletId, ownerPlayerName, x, y, direction);
    }

    public async Task MoveBullet(string bulletId, int x, int y)
    {
        await BroadcastToOthersInMyRoom("BulletMoved", bulletId, x, y);
    }

    public async Task RemoveBullet(string bulletId)
    {
        await BroadcastToOthersInMyRoom("BulletRemoved", bulletId);
    }

    public async Task DestroyBlock(int x, int y)
    {
        await BroadcastToOthersInMyRoom("BlockDestroyed", x, y);
    }

    public async Task TankHit(string playerName, int amount)
    {
        await BroadcastToOthersInMyRoom("TankHit", playerName, amount);
    }

    public async Task UpdateScore(string playerName, int points)
    {
        await BroadcastToOthersInMyRoom("ScoreUpdated", playerName, points);
    }

    public async Task UseAmmo(string playerName)
    {
        await BroadcastToOthersInMyRoom("AmmoUsed", playerName);
    }

    public async Task SendMessage(string playerName, string message)
    {
        await BroadcastToMyRoom("PlayerMessage", playerName, message);
    }

    public override async Task OnDisconnectedAsync(Exception? exception)
    {
        if (ConnectionToPlayer.TryRemove(Context.ConnectionId, out var playerName) &&
            ConnectionToRoomGroup.TryRemove(Context.ConnectionId, out var roomGroup))
        {
            await Clients.Group(roomGroup).SendAsync("PlayerLeft", playerName);
        }

        await base.OnDisconnectedAsync(exception);
    }

    private static List<string> PlayersInRoom(string roomGroup) =>
        ConnectionToRoomGroup
            .Where(kv => kv.Value == roomGroup)
            .Select(kv => ConnectionToPlayer.TryGetValue(kv.Key, out var name) ? name : null)
            .Where(name => name is not null)
            .Select(name => name!)
            .ToList();

    private Task BroadcastToMyRoom(string method, params object[] args)
    {
        if (!ConnectionToRoomGroup.TryGetValue(Context.ConnectionId, out var roomGroup))
        {
            return Task.CompletedTask;
        }

        return Clients.Group(roomGroup).SendAsync(method, args);
    }

    private Task BroadcastToOthersInMyRoom(string method, params object[] args)
    {
        if (!ConnectionToRoomGroup.TryGetValue(Context.ConnectionId, out var roomGroup))
        {
            return Task.CompletedTask;
        }

        return Clients.OthersInGroup(roomGroup).SendAsync(method, args);
    }
}
