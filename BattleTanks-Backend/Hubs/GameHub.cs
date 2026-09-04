using System.Collections.Concurrent;
using BattleTanks_Backend.Application;
using Microsoft.AspNetCore.SignalR;

namespace BattleTanks_Backend.Hubs;

public class GameHub(
    IGameRoomService gameRoomService,
    IPlayerRepository playerRepository,
    RoomService roomService,
    IRoomEventHistory eventHistory) : Hub
{
    // connectionId -> playerName / roomId
    private static readonly ConcurrentDictionary<string, string> ConnectionToPlayer = new();
    private static readonly ConcurrentDictionary<string, int> ConnectionToRoomId = new();

    // playerName -> connectionId  (so we can evict the previous connection on reconnect)
    private static readonly ConcurrentDictionary<string, string> PlayerToConnection = new();

    private static readonly object RoomOrderLock = new();

    public static string RoomGroupName(int roomId) => $"room-{roomId}";

    public async Task<bool> JoinGame(string playerName, int roomId)
    {
        var roomGroup = RoomGroupName(roomId);

        // If this player already has a different active connection, evict it.
        // This handles the refresh/new-tab scenario without blocking the new join.
        lock (RoomOrderLock)
        {
            if (PlayerToConnection.TryGetValue(playerName, out var oldConn) &&
                oldConn != Context.ConnectionId)
            {
                // Clean up the stale connection maps
                ConnectionToPlayer.TryRemove(oldConn, out _);
                ConnectionToRoomId.TryRemove(oldConn, out _);
            }

            PlayerToConnection[playerName] = Context.ConnectionId;
        }

        ConnectionToPlayer[Context.ConnectionId] = playerName;
        ConnectionToRoomId[Context.ConnectionId] = roomId;

        var tank = gameRoomService.JoinRoom(roomId, playerName);

        await Groups.AddToGroupAsync(Context.ConnectionId, roomGroup);

        var player = await playerRepository.GetByUsernameAsync(playerName);
        if (player is not null)
        {
            await roomService.JoinRoomAsync(roomId, player.Id);
        }

        var tanks = gameRoomService.GetTanks(roomId);
        var destroyedBlocks = gameRoomService.GetDestroyedBlocks(roomId);
        var powerUps = gameRoomService.GetPowerUps(roomId);
        await Clients.Caller.SendCoreAsync("GameStateSnapshot", [tanks, destroyedBlocks, powerUps]);
        var history = await eventHistory.GetAsync(roomId, Context.ConnectionAborted);
        await Clients.Caller.SendCoreAsync("GameEventHistory", [history]);

        await Clients.Group(roomGroup).SendCoreAsync("PlayerJoined", [tank]);

        return true;
    }

    public Task Move(string playerName, string direction)
    {
        if (!ConnectionToRoomId.TryGetValue(Context.ConnectionId, out var roomId))
        {
            return Task.CompletedTask;
        }

        var result = gameRoomService.TryMoveTank(roomId, playerName, direction);
        return Clients.Group(RoomGroupName(roomId))
            .SendCoreAsync("TankMoved", [playerName, result.X, result.Y, result.Direction, !result.Accepted]);
    }

    public async Task Shoot(string playerName)
    {
        if (!ConnectionToRoomId.TryGetValue(Context.ConnectionId, out var roomId))
        {
            return;
        }

        var spawn = gameRoomService.TrySpawnBullet(roomId, playerName);
        if (spawn is null)
        {
            return;
        }

        var group = Clients.Group(RoomGroupName(roomId));
        await group.SendCoreAsync("BulletSpawned", [spawn.Bullet.Id, spawn.Bullet.OwnerPlayerName, spawn.Bullet.X, spawn.Bullet.Y, spawn.Bullet.Direction]);
        await group.SendCoreAsync("AmmoUpdated", [playerName, spawn.RemainingAmmo]);
    }

    public Task SendMessage(string message)
    {
        if (!ConnectionToRoomId.TryGetValue(Context.ConnectionId, out var roomId) ||
            !ConnectionToPlayer.TryGetValue(Context.ConnectionId, out var playerName))
        {
            return Task.CompletedTask;
        }

        var trimmedMessage = message?.Trim();
        if (string.IsNullOrEmpty(trimmedMessage) || trimmedMessage.Length > 500)
        {
            throw new HubException("Message must contain 1 to 500 non-whitespace characters.");
        }

        return Clients.Group(RoomGroupName(roomId)).SendCoreAsync("PlayerMessage", [playerName, trimmedMessage]);
    }

    public async Task LeaveGame()
    {
        var (playerName, roomId) = LeaveRoomState(Context.ConnectionId);
        if (playerName is null || roomId is null)
        {
            return;
        }

        var roomGroup = RoomGroupName(roomId.Value);
        await Groups.RemoveFromGroupAsync(Context.ConnectionId, roomGroup);
        await Clients.Group(roomGroup).SendCoreAsync("PlayerLeft", [playerName]);

        var player = await playerRepository.GetByUsernameAsync(playerName);
        if (player is not null)
        {
            await roomService.LeaveRoomAsync(roomId.Value, player.Id);
        }
    }

    public override async Task OnDisconnectedAsync(Exception? exception)
    {
        var (playerName, roomId) = LeaveRoomState(Context.ConnectionId);

        if (playerName is not null && roomId is not null)
        {
            await Clients.Group(RoomGroupName(roomId.Value)).SendCoreAsync("PlayerLeft", [playerName]);

            var player = await playerRepository.GetByUsernameAsync(playerName);
            if (player is not null)
            {
                await roomService.LeaveRoomAsync(roomId.Value, player.Id);
            }
        }

        await base.OnDisconnectedAsync(exception);
    }

    private (string? PlayerName, int? RoomId) LeaveRoomState(string connectionId)
    {
        if (!ConnectionToPlayer.TryRemove(connectionId, out var playerName) ||
            !ConnectionToRoomId.TryRemove(connectionId, out var roomId))
        {
            return (null, null);
        }

        // Remove from reverse lookup only if this connection is still current
        lock (RoomOrderLock)
        {
            if (PlayerToConnection.TryGetValue(playerName, out var currentConn) &&
                currentConn == connectionId)
            {
                PlayerToConnection.TryRemove(playerName, out _);
            }
        }

        gameRoomService.LeaveRoom(roomId, playerName);

        return (playerName, roomId);
    }
}
