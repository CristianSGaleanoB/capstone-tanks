using BattleTanks_Backend.Application;
using BattleTanks_Backend.Controllers.Dtos;
using Microsoft.AspNetCore.Mvc;

namespace BattleTanks_Backend.Controllers;

[ApiController]
[Route("api/room")]
public class RoomController : ControllerBase
{
    private readonly RoomService _roomService;
    private readonly ITokenService _tokenService;

    public RoomController(RoomService roomService, ITokenService tokenService)
    {
        _roomService = roomService;
        _tokenService = tokenService;
    }

    [HttpGet]
    public async Task<ActionResult<List<RoomResponse>>> GetAll()
    {
        var rooms = await _roomService.ListRoomsAsync();
        return Ok(rooms.Select(RoomResponse.From));
    }

    [HttpPost]
    public async Task<ActionResult<RoomResponse>> Create(CreateRoomRequest request)
    {
        if (GetAuthenticatedPlayerId() is null)
        {
            return Unauthorized(new ErrorResponse("Se requiere iniciar sesión para crear una sala"));
        }

        var room = await _roomService.CreateRoomAsync(request.MapName);
        return Created(string.Empty, RoomResponse.From(room));
    }

    [HttpPut("{id}/join")]
    public async Task<ActionResult<RoomResponse>> Join(int id)
    {
        var playerId = GetAuthenticatedPlayerId();
        if (playerId is null)
        {
            return Unauthorized(new ErrorResponse("Se requiere iniciar sesión para unirse a una sala"));
        }

        var result = await _roomService.JoinRoomAsync(id, playerId.Value);

        return result.Outcome switch
        {
            RoomJoinOutcome.RoomNotFound => NotFound(new ErrorResponse("La sala no existe")),
            RoomJoinOutcome.RoomFull => Conflict(new ErrorResponse("Sala llena")),
            _ => Ok(RoomResponse.From(result.Session!)),
        };
    }

    private int? GetAuthenticatedPlayerId()
    {
        var header = Request.Headers.Authorization.ToString();
        if (string.IsNullOrEmpty(header) || !header.StartsWith("Bearer "))
        {
            return null;
        }

        var token = header["Bearer ".Length..];
        return _tokenService.ValidatePlayerToken(token);
    }
}
