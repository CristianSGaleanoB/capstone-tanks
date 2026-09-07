import { Component, inject, OnInit } from '@angular/core';
import { RouterOutlet } from '@angular/router';
import { GameService } from './game.service';
import { GameStore } from './store/game.store';
import { MapStore } from './store/map.store';
import { BulletsStore } from './store/bullet.store';
import { PowerUpsStore } from './store/power-up.store';
import { ChatStore } from './store/chat.store';
import { LatencyStore } from './store/latency.store';
import { GameCanvas } from './game-canvas/game-canvas';

const AMMO_BOOST_DURATION_MS = 10_000;
const INVULNERABILITY_DURATION_MS = 8_000;

@Component({
  selector: 'app-root',
  imports: [RouterOutlet, GameCanvas],
  templateUrl: './app.html',
  styleUrl: './app.scss',
})
export class App implements OnInit {
  private readonly gameService = inject(GameService);
  readonly store = inject(GameStore);
  private readonly mapStore = inject(MapStore);
  private readonly bulletsStore = inject(BulletsStore);
  private readonly powerUpsStore = inject(PowerUpsStore);
  private readonly chatStore = inject(ChatStore);
  private readonly latencyStore = inject(LatencyStore);

  ngOnInit(): void {
    this.gameService.startConnection().then(() => {
      this.gameService.onGameStateSnapshot((tanks, destroyedBlocks, powerUps) => {
        this.store.hydratePlayers(tanks);
        this.mapStore.applyDestroyedBlocks(destroyedBlocks);
        this.powerUpsStore.hydratePowerUps(powerUps);
      });

      this.gameService.onPlayerJoined((tank) => {
        this.store.upsertPlayer(tank);
      });

      this.gameService.onTankMoved((playerName, x, y, direction) => {
        this.store.movePlayer(playerName, x, y, direction);
        if (playerName === this.gameService.playerName()) {
          this.latencyStore.recordMoveEcho();
        }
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
        if (ownerPlayerName === this.gameService.playerName()) {
          this.latencyStore.recordShootEcho();
        }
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

      this.gameService.onPowerUpSpawned((id, type, x, y) => {
        this.powerUpsStore.addPowerUp({ id, type, x, y });
      });

      this.gameService.onPowerUpCollected((powerUpId, playerName, type) => {
        this.powerUpsStore.removePowerUp(powerUpId);

        if (type === 'AmmoBoost') {
          this.store.setBuffExpiry(
            playerName,
            'ammoBoost',
            new Date(Date.now() + AMMO_BOOST_DURATION_MS).toISOString(),
          );
        } else if (type === 'Invulnerability') {
          this.store.setBuffExpiry(
            playerName,
            'invulnerability',
            new Date(Date.now() + INVULNERABILITY_DURATION_MS).toISOString(),
          );
        }
      });

      this.gameService.onPowerUpEffectEnded((playerName, type) => {
        if (type === 'AmmoBoost') {
          this.store.setBuffExpiry(playerName, 'ammoBoost', null);
        } else if (type === 'Invulnerability') {
          this.store.setBuffExpiry(playerName, 'invulnerability', null);
        }
      });

      this.gameService.onPlayerMessage((playerName, message) => {
        this.chatStore.addMessage(playerName, message);
      });

      this.gameService.onGameOver((winnerPlayerName, finalScores) => {
        this.store.setWinner(winnerPlayerName, finalScores);
      });
    });
  }
}
