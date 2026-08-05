using BattleTanksMinimalAPI.Domain;

namespace BattleTanksMinimalAPI.Contracts;

public record CreateRoomRequest(string Name, int MaxPlayers);

public record JoinRoomRequest(int RoomId);

public record RoomResponse(int Id, string Name, int MaxPlayers, int CurrentPlayers, RoomStatus Status);
