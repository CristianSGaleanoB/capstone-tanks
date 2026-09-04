using BattleTanks_Backend.Application;
using BattleTanks_Backend.Controllers.Dtos;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace BattleTanks_Backend.Controllers;

[ApiController]
[Route("api/room")]
public class RoomController : ControllerBase
{
    private readonly RoomService _roomService;
    private readonly PlayerProvisioningService _playerProvisioningService;
    private readonly IGameRoomService _gameRoomService;

    public RoomController(
        RoomService roomService,
        PlayerProvisioningService playerProvisioningService,
        IGameRoomService gameRoomService)
    {
        _roomService = roomService;
        _playerProvisioningService = playerProvisioningService;
        _gameRoomService = gameRoomService;
    }

    [HttpGet]
    public async Task<ActionResult<List<RoomResponse>>> GetAll()
    {
        var rooms = await _roomService.ListRoomsAsync();
        return Ok(rooms.Select(RoomResponse.From));
    }

    [Authorize]
    [HttpPost]
    public async Task<ActionResult<RoomResponse>> Create(CreateRoomRequest request)
    {
        var player = await GetOrCreateCurrentPlayerAsync();

        var room = await _roomService.CreateRoomAsync(request.MapName);
        var result = await _roomService.JoinRoomAsync(room.Id, player.Id);

        return Created(string.Empty, RoomResponse.From(result.Session!));
    }

    [Authorize]
    [HttpPut("{id}/join")]
    public async Task<ActionResult<RoomResponse>> Join(int id)
    {
        var player = await GetOrCreateCurrentPlayerAsync();
        var result = await _roomService.JoinRoomAsync(id, player.Id);

        return result.Outcome switch
        {
            RoomJoinOutcome.RoomNotFound => NotFound(new ErrorResponse("La sala no existe")),
            RoomJoinOutcome.RoomFull => Conflict(new ErrorResponse("Sala llena")),
            _ => Ok(RoomResponse.From(result.Session!)),
        };
    }

    [Authorize]
    [HttpPost("{id}/leave")]
    public async Task<IActionResult> Leave(int id)
    {
        var player = await GetOrCreateCurrentPlayerAsync();
        await _roomService.LeaveRoomAsync(id, player.Id);
        _gameRoomService.LeaveRoom(id, player.Username);
        return NoContent();
    }

    private Task<Domain.Player> GetOrCreateCurrentPlayerAsync()
    {
        var keycloakId = User.FindFirst("sub")!.Value;
        var username = User.FindFirst("preferred_username")?.Value ?? keycloakId;
        var email = User.FindFirst("email")?.Value ?? string.Empty;

        return _playerProvisioningService.GetOrCreateAsync(keycloakId, username, email);
    }
}
