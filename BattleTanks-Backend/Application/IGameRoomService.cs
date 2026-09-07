namespace BattleTanks_Backend.Application;

public interface IGameRoomService
{
    TankState JoinRoom(int roomId, string playerName);
    void LeaveRoom(int roomId, string playerName);
    void CloseRoom(int roomId);
    MoveResult TryMoveTank(int roomId, string playerName, string direction);
    BulletSpawnResult? TrySpawnBullet(int roomId, string playerName);
    IReadOnlyList<BulletTickResult> AdvanceBullets(int roomId);
    IReadOnlyList<AmmoRegenResult> RegenAmmo(int roomId);
    IReadOnlyCollection<int> GetActiveRoomIds();
    IReadOnlyList<TankState> GetTanks(int roomId);
    IReadOnlyList<BlockPosition> GetDestroyedBlocks(int roomId);
    PowerUpState? TrySpawnPowerUp(int roomId);
    IReadOnlyList<PowerUpTickResult> AdvancePowerUps(int roomId);
    IReadOnlyList<PowerUpState> GetPowerUps(int roomId);
}
