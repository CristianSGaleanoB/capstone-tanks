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
        this.gameService.onGameStateSnapshot((tanks, destroyedBlocks) => {
          this.store.hydratePlayers(tanks);
          this.mapStore.applyDestroyedBlocks(destroyedBlocks);
        });

        this.gameService.onPlayerJoined((tank) => {
          this.store.upsertPlayer(tank);
        });

        this.gameService.onTankMoved((playerName, x, y, direction) => {
          this.store.movePlayer(playerName, x, y, direction);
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

        this.gameService.onBulletDestroyed((bulletId) => {
          this.bulletsStore.removeBullet(bulletId);
        });

        this.gameService.onBlockDestroyed((x, y) => {
          this.mapStore.destroyBlock(x, y);
        });

        this.gameService.onTankHit((playerName, health) => {
          this.store.damageTank(playerName, health);
        });

        this.gameService.onScoreUpdated((playerName, score) => {
          this.store.addScore(playerName, score);
        });

        this.gameService.onAmmoUpdated((playerName, ammo) => {
          this.store.setAmmo(playerName, ammo);
        });
      });
  }
}
