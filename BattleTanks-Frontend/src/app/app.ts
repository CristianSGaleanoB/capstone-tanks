import { Component, computed, inject, OnInit } from '@angular/core';
import { GameService } from './game.service';
import { Store } from '@ngrx/store';
import { addPlayer, movePlayer, removePlayer, setPlayers, shootPlayer } from './store/game.actions';
import { selectPlayers } from './store/game.selector';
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
  private readonly store = inject(Store);

  private readonly playersSignal = this.store.selectSignal(selectPlayers);
  readonly gameStarted = computed(() => this.playersSignal().length > 2);

  ngOnInit(): void {
    this.gameService.startConnection()
      .then(() => {
        this.gameService.onPlayerJoined((playerName) => {
          this.store.dispatch(addPlayer({ playerName }))
        });

        this.gameService.onPlayerMoved((playerName, direction) => {
          this.store.dispatch(movePlayer({ playerName, direction }))
        });

        this.gameService.onPlayerShot((playerName) => {
          this.store.dispatch(shootPlayer({ playerName }))
        });

        this.gameService.onPlayerList((playerNames) => {
          this.store.dispatch(setPlayers({ playerNames }))
        });

        this.gameService.onPlayerLeft((playerName) => {
          this.store.dispatch(removePlayer({ playerName }))
        });
      });
  }
}
