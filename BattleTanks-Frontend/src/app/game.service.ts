import { inject, Injectable, signal } from '@angular/core';
import { HubConnection, HubConnectionBuilder } from '@microsoft/signalr';
import { HUB_URL } from './config';
import { MqttPowerUpFeedService } from './mqtt-power-up-feed.service';

export interface TankSnapshot {
  playerName: string;
  x: number;
  y: number;
  direction: string;
  health: number;
  ammo: number;
  score: number;
  ammoBoostExpiresAt?: string | null;
  invulnerabilityExpiresAt?: string | null;
}

export interface BlockPosition {
  x: number;
  y: number;
}

export type PowerUpType = 'AmmoBoost' | 'HealthRegen' | 'Invulnerability';

export interface PowerUpSnapshot {
  id: string;
  type: PowerUpType;
  x: number;
  y: number;
  spawnedAt: string;
}

@Injectable({ providedIn: 'root' })
export class GameService {
  private readonly mqttPowerUpFeed = inject(MqttPowerUpFeedService);
  private hubConnection!: HubConnection;
  readonly playerName = signal('');
  private currentRoomId: number | null = null;

  getCurrentRoomId(): number | null {
    return this.currentRoomId;
  }

  startConnection(): Promise<void> {
    this.hubConnection = new HubConnectionBuilder()
      .withUrl(HUB_URL)
      .withAutomaticReconnect()
      .build();

    this.hubConnection.on(
      'GameEventHistory',
      (events: import('./store/mqtt-power-up-events.store').MqttGameEvent[]) =>
        this.mqttPowerUpFeed.hydrateHistory(events),
    );

    this.hubConnection.onreconnected(() => {
      if (this.currentRoomId !== null && this.playerName()) {
        this.hubConnection
          .invoke<boolean>('JoinGame', this.playerName(), this.currentRoomId)
          .catch((err) => console.error('No se pudo re-unir a la sala tras reconectar', err));
      }
    });

    return this.hubConnection.start().then(() => console.log('Hub connected'));
  }

  joinGame(playerName: string, roomId: number): Promise<boolean> {
    this.currentRoomId = roomId;
    return this.hubConnection.invoke<boolean>('JoinGame', playerName, roomId).then((accepted) => {
      if (accepted) {
        try {
          this.mqttPowerUpFeed.startRoom(roomId);
        } catch (err) {
          console.error('startRoom threw synchronously (isolated, did not break join)', err);
        }
      }
      return accepted;
    });
  }

  leaveGame(): Promise<void> {
    this.currentRoomId = null;
    this.mqttPowerUpFeed.stop();
    return this.hubConnection
      .invoke('LeaveGame')
      .catch((err) => console.error('LeaveGame failed', err));
  }

  sendMove(playerName: string, direction: string): void {
    this.hubConnection
      .invoke('Move', playerName, direction)
      .catch((err) => console.error('Move failed', err));
  }

  sendShoot(playerName: string): void {
    this.hubConnection
      .invoke('Shoot', playerName)
      .catch((err) => console.error('Shoot failed', err));
  }

  onGameStateSnapshot(
    callback: (
      tanks: TankSnapshot[],
      destroyedBlocks: BlockPosition[],
      powerUps: PowerUpSnapshot[],
    ) => void,
  ): void {
    this.hubConnection.off('GameStateSnapshot');
    this.hubConnection.on('GameStateSnapshot', callback);
  }

  onPowerUpSpawned(callback: (id: string, type: PowerUpType, x: number, y: number) => void): void {
    this.hubConnection.off('PowerUpSpawned');
    this.hubConnection.on('PowerUpSpawned', callback);
  }

  onPowerUpCollected(
    callback: (powerUpId: string, playerName: string, type: PowerUpType) => void,
  ): void {
    this.hubConnection.off('PowerUpCollected');
    this.hubConnection.on('PowerUpCollected', callback);
  }

  onPowerUpEffectEnded(callback: (playerName: string, type: PowerUpType) => void): void {
    this.hubConnection.off('PowerUpEffectEnded');
    this.hubConnection.on('PowerUpEffectEnded', callback);
  }

  onTankMoved(
    callback: (
      playerName: string,
      x: number,
      y: number,
      direction: string,
      blocked: boolean,
    ) => void,
  ): void {
    this.hubConnection.off('TankMoved');
    this.hubConnection.on('TankMoved', callback);
  }

  onBulletSpawned(
    callback: (
      bulletId: string,
      ownerPlayerName: string,
      x: number,
      y: number,
      direction: string,
    ) => void,
  ): void {
    this.hubConnection.off('BulletSpawned');
    this.hubConnection.on('BulletSpawned', callback);
  }

  onBulletMoved(callback: (bulletId: string, x: number, y: number) => void): void {
    this.hubConnection.off('BulletMoved');
    this.hubConnection.on('BulletMoved', callback);
  }

  onBulletDestroyed(callback: (bulletId: string, reason: string) => void): void {
    this.hubConnection.off('BulletDestroyed');
    this.hubConnection.on('BulletDestroyed', callback);
  }

  onBlockDestroyed(callback: (x: number, y: number) => void): void {
    this.hubConnection.off('BlockDestroyed');
    this.hubConnection.on('BlockDestroyed', callback);
  }

  onTankHit(callback: (playerName: string, health: number) => void): void {
    this.hubConnection.off('TankHit');
    this.hubConnection.on('TankHit', callback);
  }

  onScoreUpdated(callback: (playerName: string, score: number) => void): void {
    this.hubConnection.off('ScoreUpdated');
    this.hubConnection.on('ScoreUpdated', callback);
  }

  onAmmoUpdated(callback: (playerName: string, ammo: number) => void): void {
    this.hubConnection.off('AmmoUpdated');
    this.hubConnection.on('AmmoUpdated', callback);
  }

  onPlayerJoined(callback: (tank: TankSnapshot) => void): void {
    this.hubConnection.off('PlayerJoined');
    this.hubConnection.on('PlayerJoined', callback);
  }

  onGameOver(
    callback: (winnerPlayerName: string, finalScores: { playerName: string; score: number }[]) => void,
  ): void {
    this.hubConnection.off('GameOver');
    this.hubConnection.on('GameOver', callback);
  }

  sendMessage(message: string): Promise<boolean> {
    const sanitizedMessage = message.trim();
    if (!sanitizedMessage || sanitizedMessage.length > 500) {
      return Promise.resolve(false);
    }

    return this.hubConnection
      .invoke('SendMessage', sanitizedMessage)
      .then(() => true)
      .catch((err) => {
        console.error('SendMessage failed', err);
        return false;
      });
  }

  onPlayerMessage(callback: (playerName: string, message: string) => void): void {
    this.hubConnection.off('PlayerMessage');
    this.hubConnection.on('PlayerMessage', callback);
  }

  onPlayerLeft(callback: (playerName: string) => void): void {
    this.hubConnection.off('PlayerLeft');
    this.hubConnection.on('PlayerLeft', callback);
  }
}
