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

    joinGame(playerName: string): void {
        this.hubConnection.invoke("JoinGame", playerName);
    }

    sendMove(playerName:string, direction: string): void {
        this.hubConnection.invoke("Move", playerName, direction);
    }

    sendShoot(playerName: string): void {
        this.hubConnection.invoke("Shoot", playerName);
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