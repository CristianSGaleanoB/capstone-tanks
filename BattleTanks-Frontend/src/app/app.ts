import { Component, signal, OnInit } from '@angular/core';
import { RouterOutlet } from '@angular/router';
import { GameService } from './game.service';
import { Store } from '@ngrx/store';
import { addPlayer, movePlayer, shootPlayer } from './store/game.actions';
import { Tank } from './tank/tank';

@Component({
  selector: 'app-root',
  imports: [RouterOutlet, Tank],
  templateUrl: './app.html',
  styleUrl: './app.scss'
})
export class App implements OnInit {
  constructor(
    private gameService: GameService,
    private store: Store
  ){}

  ngOnInit(): void {
    this.gameService.startConnection()
      .then(() => {
        this.gameService.onPlayerJoined((playerName: string) => {
          console.log(`[Event received] Player connected: ${playerName}`);
          this.store.dispatch(addPlayer({ playerName }))
        });

        this.gameService.onPlayerMoved((playerName: string, direction: string) => {
          console.log(`[Event received] ${playerName} moved: ${direction}`);
          this.store.dispatch(movePlayer({ playerName, direction }))
        });

        this.gameService.onPlayerShot((playerName: string) => {
          console.log(`[Event received] ${playerName} shot`);
          this.store.dispatch(shootPlayer({ playerName }))
        });

        this.gameService.joinGame("TestPlayer");
      });
  }
  protected readonly title = signal('BattleTanks-Frontend');
}
