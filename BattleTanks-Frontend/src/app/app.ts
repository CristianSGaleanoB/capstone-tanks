import { Component, inject, OnInit } from '@angular/core';
import { GameService } from './game.service';
import { GameStore } from './store/game.store';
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
      });
  }
}
