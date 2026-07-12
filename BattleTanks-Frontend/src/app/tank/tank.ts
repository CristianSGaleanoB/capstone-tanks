import { Component, HostListener } from '@angular/core';
import { GameService } from '../game.service';
import { Store, } from '@ngrx/store';
import { selectPlayers } from '../store/game.selector';
import { Observable } from 'rxjs';
import { Player } from '../store/game.reducer';
import { AsyncPipe } from '@angular/common' 

@Component({
  selector: 'app-tank',
  imports: [ AsyncPipe ],
  templateUrl: './tank.html',
  styleUrl: './tank.scss',
})
export class Tank {
  readonly player$: Observable<Player[]>;

  constructor(
    private gameService: GameService,
    private store: Store
  ){
    this.player$ = this.store.select(selectPlayers);
  }

  readonly directionKey: Record<string, string> = {
    'ArrowUp': 'up',
    'ArrowDown': 'down',
    'ArrowLeft': 'left',
    'ArrowRight': 'right'
  };

  @HostListener('document:keydown', [ '$event' ])
  handleKeyDown(event: KeyboardEvent): void {
    const direction = this.directionKey[event.key];
    if(direction){
      this.gameService.sendMove("TestPlayer", direction);
    }

    console.log("Key press: ", event.key);
  }
}
