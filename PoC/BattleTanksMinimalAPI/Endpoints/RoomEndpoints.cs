using System.IdentityModel.Tokens.Jwt;
using System.Security.Claims;
using BattleTanksMinimalAPI.Contracts;
using BattleTanksMinimalAPI.Data;
using BattleTanksMinimalAPI.Domain;
using Microsoft.EntityFrameworkCore;

namespace BattleTanksMinimalAPI.Endpoints;

public static class RoomEndpoints
{
    public static void MapRoomEndpoints(this IEndpointRouteBuilder app)
    {
        var group = app.MapGroup("/rooms").WithTags("Rooms").RequireAuthorization();

        group.MapGet("/", async (AppDbContext db) =>
        {
            var rooms = await db.Rooms
                .Select(r => new RoomResponse(r.Id, r.Name, r.MaxPlayers, r.RoomPlayers.Count, r.Status))
                .ToListAsync();

            return Results.Ok(rooms);
        })
        .WithName("ListRooms")
        .WithSummary("Lists every room and its current occupancy")
        .Produces<List<RoomResponse>>(StatusCodes.Status200OK)
        .Produces(StatusCodes.Status401Unauthorized);

        group.MapGet("/{id:int}", async (int id, AppDbContext db) =>
        {
            var room = await db.Rooms
                .Where(r => r.Id == id)
                .Select(r => new RoomResponse(r.Id, r.Name, r.MaxPlayers, r.RoomPlayers.Count, r.Status))
                .SingleOrDefaultAsync();

            return room is null ? Results.NotFound() : Results.Ok(room);
        })
        .WithName("GetRoom")
        .WithSummary("Gets a single room by id")
        .Produces<RoomResponse>(StatusCodes.Status200OK)
        .Produces(StatusCodes.Status404NotFound)
        .Produces(StatusCodes.Status401Unauthorized);

        group.MapPost("/", async (CreateRoomRequest request, AppDbContext db) =>
        {
            var room = new Room { Name = request.Name, MaxPlayers = request.MaxPlayers };
            db.Rooms.Add(room);
            await db.SaveChangesAsync();

            var response = new RoomResponse(room.Id, room.Name, room.MaxPlayers, 0, room.Status);
            return Results.Created($"/rooms/{room.Id}", response);
        })
        .WithName("CreateRoom")
        .WithSummary("Creates a new room")
        .Produces<RoomResponse>(StatusCodes.Status201Created)
        .Produces(StatusCodes.Status401Unauthorized);

        group.MapPut("/{id:int}", async (int id, CreateRoomRequest request, AppDbContext db) =>
        {
            var room = await db.Rooms
                .Include(r => r.RoomPlayers)
                .SingleOrDefaultAsync(r => r.Id == id);

            if (room is null)
            {
                return Results.NotFound();
            }

            if (request.MaxPlayers < room.RoomPlayers.Count)
            {
                return Results.Conflict(new { message = "MaxPlayers cannot be lower than the current player count." });
            }

            room.Name = request.Name;
            room.MaxPlayers = request.MaxPlayers;
            await db.SaveChangesAsync();

            var response = new RoomResponse(room.Id, room.Name, room.MaxPlayers, room.RoomPlayers.Count, room.Status);
            return Results.Ok(response);
        })
        .WithName("UpdateRoom")
        .WithSummary("Updates a room's name or capacity")
        .Produces<RoomResponse>(StatusCodes.Status200OK)
        .Produces(StatusCodes.Status404NotFound)
        .Produces(StatusCodes.Status409Conflict)
        .Produces(StatusCodes.Status401Unauthorized);

        group.MapDelete("/{id:int}", async (int id, AppDbContext db) =>
        {
            var room = await db.Rooms.FindAsync(id);
            if (room is null)
            {
                return Results.NotFound();
            }

            db.Rooms.Remove(room);
            await db.SaveChangesAsync();
            return Results.NoContent();
        })
        .WithName("DeleteRoom")
        .WithSummary("Deletes a room")
        .Produces(StatusCodes.Status204NoContent)
        .Produces(StatusCodes.Status404NotFound)
        .Produces(StatusCodes.Status401Unauthorized);

        group.MapPost("/{id:int}/join", async (int id, ClaimsPrincipal user, AppDbContext db) =>
        {
            var playerId = int.Parse(user.FindFirstValue(JwtRegisteredClaimNames.Sub)!);

            var room = await db.Rooms
                .Include(r => r.RoomPlayers)
                .SingleOrDefaultAsync(r => r.Id == id);

            if (room is null)
            {
                return Results.NotFound();
            }

            if (room.RoomPlayers.Any(rp => rp.PlayerId == playerId))
            {
                return Results.Conflict(new { message = "Player already joined this room." });
            }

            if (room.RoomPlayers.Count >= room.MaxPlayers)
            {
                return Results.Conflict(new { message = "Room is full." });
            }

            room.RoomPlayers.Add(new RoomPlayer { RoomId = room.Id, PlayerId = playerId });
            await db.SaveChangesAsync();

            var response = new RoomResponse(room.Id, room.Name, room.MaxPlayers, room.RoomPlayers.Count, room.Status);
            return Results.Ok(response);
        })
        .WithName("JoinRoom")
        .WithSummary("Joins the authenticated player into a room")
        .Produces<RoomResponse>(StatusCodes.Status200OK)
        .Produces(StatusCodes.Status404NotFound)
        .Produces(StatusCodes.Status409Conflict)
        .Produces(StatusCodes.Status401Unauthorized);
    }
}
