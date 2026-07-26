import { Component, inject, OnInit } from '@angular/core';
import { GameService } from './game.service';
import { GameStore } from './store/game.store';
import { MapStore } from './store/map.store';
import { BulletsStore } from './store/bullet.store';
import { WaitingRoom } from './waiting-room/waiting-room';
import { GameCanvas } from './game-canvas/game-canvas';

@Component({
  selector: 'app-root',
  imports: [WaitingRoom, GameCanvas],
  templateUrl: './app.html',
  styleUrl: './app.scss'
})
export class App implements OnInit {
  private readonly gameService = inject(GameService);
  readonly store = inject(GameStore);
  private readonly mapStore = inject(MapStore);
  private readonly bulletsStore = inject(BulletsStore);

  ngOnInit(): void {
    this.gameService.startConnection()
      .then(() => {
        this.gameService.onPlayerJoined((playerName) => {
          this.store.addPlayer(playerName);
        });

        this.gameService.onPlayerMoved((playerName, direction) => {
          this.store.movePlayer(playerName, direction);
        });

        this.gameService.onPlayerShot(() => {
          // no-op for now
        });

        this.gameService.onPlayerList((playerNames) => {
          this.store.setPlayers(playerNames);
        });

        this.gameService.onPlayerLeft((playerName) => {
          this.store.removePlayer(playerName);
        });

        this.gameService.onBulletSpawned((bulletId, ownerPlayerName, x, y, direction) => {
          this.bulletsStore.addBullet({
            id: bulletId,
            ownerPlayerName,
            x,
            y,
            direction: direction as 'up' | 'down' | 'left' | 'right',
          });
        });

        this.gameService.onBulletMoved((bulletId, x, y) => {
          this.bulletsStore.updateBullet(bulletId, x, y);
        });

        this.gameService.onBulletRemoved((bulletId) => {
          this.bulletsStore.removeBullet(bulletId);
        });

        this.gameService.onBlockDestroyed((x, y) => {
          this.mapStore.destroyBlock(x, y);
        });

        this.gameService.onTankHit((playerName, amount) => {
          this.store.damageTank(playerName, amount);
        });

        this.gameService.onScoreUpdated((playerName, points) => {
          this.store.addScore(playerName, points);
        });

        this.gameService.onAmmoUsed((playerName) => {
          this.store.useAmmo(playerName);
        });
      });
  }
}
