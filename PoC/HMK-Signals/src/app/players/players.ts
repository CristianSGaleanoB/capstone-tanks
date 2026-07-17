import { Component, inject } from '@angular/core';
import { PlayersStore } from './players.store';

@Component({
  selector: 'app-players',
  imports: [],
  templateUrl: './players.html',
  styleUrl: './players.scss',
})
export class Players {
  readonly store = inject(PlayersStore);

  newPlayerName = '';

  addPlayer(): void {
    const name = this.newPlayerName.trim();
    if (!name) return;
    this.store.addPlayer(name);
    this.newPlayerName = '';
  }

  removePlayer(id: number): void {
    this.store.removePlayer(id);
  }

  selectPlayer(id: number): void {
    this.store.selectPlayer(id);
  }

  addScore(id: number, points: number): void {
    const player = this.store
      .players()
      .find((p) => p.id === id);
    if (player) {
      this.store.updateScore(id, player.score + points);
    }
  }

  damagePlayer(id: number): void {
    const player = this.store
      .players()
      .find((p) => p.id === id);
    if (player) {
      this.store.updateHealth(id, player.health - 25);
    }
  }

  movePlayer(id: number, dx: number, dy: number): void {
    this.store.movePlayer(id, dx, dy);
  }
}
