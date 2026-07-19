import { Component, signal, inject } from '@angular/core';
import { GameService } from '../game.service';
import { GameStore } from '../store/game.store';

@Component({
  selector: 'app-waiting-room',
  imports: [],
  templateUrl: './waiting-room.html',
  styleUrl: './waiting-room.scss',
})
export class WaitingRoom {
  private readonly gameService = inject(GameService);
  readonly store = inject(GameStore);

  readonly playerName = signal('');
  readonly joined = signal(false);
  readonly messages = signal<{ playerName: string; message: string }[]>([]);
  readonly chatMessage = signal('');

  join(): void {
    const name = this.playerName().trim();
    if (!name) return;

    this.gameService.joinGame(name);
    this.gameService.playerName.set(name);
    this.joined.set(true);
    this.gameService.onPlayerMessage((playerName, message) => {
      this.messages.update((msgs) => [...msgs, { playerName, message }]);
    });
  }

  sendMessage(): void {
    const msg = this.chatMessage().trim();
    if (!msg) return;

    this.gameService.sendMessage(this.playerName(), msg);
    this.chatMessage.set('');
  }
}
