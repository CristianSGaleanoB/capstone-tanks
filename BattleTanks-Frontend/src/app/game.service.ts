import { Injectable, signal } from "@angular/core";
import { HubConnection, HubConnectionBuilder } from "@microsoft/signalr";
import { HUB_URL } from "./config";

@Injectable({ providedIn: 'root'})
export class GameService {
    private hubConnection! : HubConnection;
    readonly playerName = signal('');

    startConnection(): Promise<void> {
        this.hubConnection = new HubConnectionBuilder()
        .withUrl(HUB_URL)
        .withAutomaticReconnect()
        .build();

        return this.hubConnection.start()
        .then(() => console.log("Hub connected"));
    }

    joinGame(playerName: string, roomId: number): Promise<boolean> {
        return this.hubConnection.invoke<boolean>("JoinGame", playerName, roomId);
    }

    sendMove(playerName:string, direction: string): void {
        this.hubConnection.invoke("Move", playerName, direction);
    }

    sendShoot(playerName: string): void {
        this.hubConnection.invoke("Shoot", playerName);
    }

    spawnBullet(bulletId: string, ownerPlayerName: string, x: number, y: number, direction: string): void {
        this.hubConnection.invoke("SpawnBullet", bulletId, ownerPlayerName, x, y, direction)
            .catch(err => console.error('SpawnBullet failed, ¿reiniciaste el backend?', err));
    }

    onBulletSpawned(callback: (bulletId: string, ownerPlayerName: string, x: number, y: number, direction: string) => void): void {
        this.hubConnection.off("BulletSpawned");
        this.hubConnection.on("BulletSpawned", callback);
    }

    moveBullet(bulletId: string, x: number, y: number): void {
        this.hubConnection.invoke("MoveBullet", bulletId, x, y)
            .catch(err => console.error('MoveBullet failed, ¿reiniciaste el backend?', err));
    }

    onBulletMoved(callback: (bulletId: string, x: number, y: number) => void): void {
        this.hubConnection.off("BulletMoved");
        this.hubConnection.on("BulletMoved", callback);
    }

    removeBulletRemote(bulletId: string): void {
        this.hubConnection.invoke("RemoveBullet", bulletId);
    }

    onBulletRemoved(callback: (bulletId: string) => void): void {
        this.hubConnection.off("BulletRemoved");
        this.hubConnection.on("BulletRemoved", callback);
    }

    destroyBlock(x: number, y: number): void {
        this.hubConnection.invoke("DestroyBlock", x, y);
    }

    onBlockDestroyed(callback: (x: number, y: number) => void): void {
        this.hubConnection.off("BlockDestroyed");
        this.hubConnection.on("BlockDestroyed", callback);
    }

    tankHit(playerName: string, amount: number): void {
        this.hubConnection.invoke("TankHit", playerName, amount);
    }

    onTankHit(callback: (playerName: string, amount: number) => void): void {
        this.hubConnection.off("TankHit");
        this.hubConnection.on("TankHit", callback);
    }

    updateScoreRemote(playerName: string, points: number): void {
        this.hubConnection.invoke("UpdateScore", playerName, points);
    }

    onScoreUpdated(callback: (playerName: string, points: number) => void): void {
        this.hubConnection.off("ScoreUpdated");
        this.hubConnection.on("ScoreUpdated", callback);
    }

    useAmmoRemote(playerName: string): void {
        this.hubConnection.invoke("UseAmmo", playerName)
            .catch(err => console.error('UseAmmo failed, ¿reiniciaste el backend?', err));
    }

    onAmmoUsed(callback: (playerName: string) => void): void {
        this.hubConnection.off("AmmoUsed");
        this.hubConnection.on("AmmoUsed", callback);
    }

    onPlayerJoined(callback: (playerName: string) => void): void {
        this.hubConnection.off("PlayerJoined");
        this.hubConnection.on("PlayerJoined", callback);
    }

    onPlayerMoved(callback: (playerName: string, direction: string) => void): void {
        this.hubConnection.off("PlayerMoved");
        this.hubConnection.on("PlayerMoved", callback);
    }

    onPlayerShot(callback: (playerName: string) => void): void {
        this.hubConnection.off("PlayerShot");
        this.hubConnection.on("PlayerShot", callback);
    }

    sendMessage(playerName: string, message: string): void {
        this.hubConnection.invoke("SendMessage", playerName, message);
    }

    onPlayerMessage(callback: (playerName: string, message: string) => void): void {
        this.hubConnection.off("PlayerMessage");
        this.hubConnection.on("PlayerMessage", callback);
    }

    onPlayerList(callback: (playerNames: string[]) => void): void {
        this.hubConnection.off("PlayerList");
        this.hubConnection.on("PlayerList", callback);
    }

    onPlayerLeft(callback: (playerName: string) => void): void {
        this.hubConnection.off("PlayerLeft");
        this.hubConnection.on("PlayerLeft", callback);
    }
}