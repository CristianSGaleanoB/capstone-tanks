using BattleTanksMinimalAPI.Auth;
using BattleTanksMinimalAPI.Contracts;
using BattleTanksMinimalAPI.Data;
using BattleTanksMinimalAPI.Domain;
using Microsoft.AspNetCore.Identity;
using Microsoft.EntityFrameworkCore;

namespace BattleTanksMinimalAPI.Endpoints;

public static class AuthEndpoints
{
    public static void MapAuthEndpoints(this IEndpointRouteBuilder app)
    {
        var group = app.MapGroup("/auth").WithTags("Auth");
        var hasher = new PasswordHasher<Player>();

        group.MapPost("/register", async (RegisterRequest request, AppDbContext db, TokenService tokenService) =>
        {
            var alreadyTaken = await db.Players
                .AnyAsync(p => p.Username == request.Username || p.Email == request.Email);

            if (alreadyTaken)
            {
                return Results.Conflict(new { message = "Username or email already taken." });
            }

            var player = new Player
            {
                Username = request.Username,
                Email = request.Email
            };
            player.PasswordHash = hasher.HashPassword(player, request.Password);

            db.Players.Add(player);
            await db.SaveChangesAsync();

            var (token, expiresAt) = tokenService.GenerateToken(player);
            return Results.Created($"/players/{player.Id}", new AuthResponse(token, expiresAt, player.Username));
        })
        .WithName("Register")
        .WithSummary("Registers a new player and returns a JWT")
        .Produces<AuthResponse>(StatusCodes.Status201Created)
        .Produces(StatusCodes.Status409Conflict);

        group.MapPost("/login", async (LoginRequest request, AppDbContext db, TokenService tokenService) =>
        {
            var player = await db.Players.SingleOrDefaultAsync(p => p.Username == request.Username);
            if (player is null)
            {
                return Results.Unauthorized();
            }

            var verification = hasher.VerifyHashedPassword(player, player.PasswordHash, request.Password);
            if (verification == PasswordVerificationResult.Failed)
            {
                return Results.Unauthorized();
            }

            var (token, expiresAt) = tokenService.GenerateToken(player);
            return Results.Ok(new AuthResponse(token, expiresAt, player.Username));
        })
        .WithName("Login")
        .WithSummary("Authenticates a player and returns a JWT")
        .Produces<AuthResponse>(StatusCodes.Status200OK)
        .Produces(StatusCodes.Status401Unauthorized);
    }
}
