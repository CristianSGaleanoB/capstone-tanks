import { Injectable } from "@angular/core";
import { HubConnection, HubConnectionBuilder } from "@microsoft/signalr";
import { HUB_URL } from "./config";

@Injectable({ providedIn: 'root'})
export class GameService {
    private hubConnection! : HubConnection;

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


}