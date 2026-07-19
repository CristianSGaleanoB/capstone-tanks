import { Component, HostListener, inject } from '@angular/core';
import { GameService } from '../game.service';
import { GameStore, Player } from '../store/game.store';

@Component({
  selector: 'app-tank',
  templateUrl: './tank.html',
  styleUrl: './tank.scss',
})
export class Tank {
  private readonly gameService = inject(GameService);
  readonly store = inject(GameStore);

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
