import { Component, signal, inject } from '@angular/core';
import { HttpErrorResponse } from '@angular/common/http';
import { GameService } from '../game.service';
import { GameStore } from '../store/game.store';
import { AuthService } from '../auth.service';
import { RoomService, Room } from '../room.service';

interface Benchmark {
  endpoint: string;
  ms: number;
}

@Component({
  selector: 'app-waiting-room',
  imports: [],
  templateUrl: './waiting-room.html',
  styleUrl: './waiting-room.scss',
})
export class WaitingRoom {
  private readonly gameService = inject(GameService);
  private readonly authService = inject(AuthService);
  private readonly roomService = inject(RoomService);
  readonly store = inject(GameStore);

  readonly playerName = signal('');
  readonly joined = signal(false);
  readonly messages = signal<{ playerName: string; message: string }[]>([]);
  readonly chatMessage = signal('');

  readonly authMode = signal<'register' | 'login'>('register');
  readonly username = signal('');
  readonly password = signal('');
  readonly email = signal('');
  readonly authed = signal(false);
  readonly authError = signal<string | null>(null);

  readonly rooms = signal<Room[]>([]);
  readonly roomError = signal<string | null>(null);
  readonly newRoomMap = signal('map-1');

  readonly benchmarks = signal<Benchmark[]>([]);

  toggleAuthMode(): void {
    this.authMode.set(this.authMode() === 'register' ? 'login' : 'register');
    this.authError.set(null);
  }

  submitAuth(): void {
    const username = this.username().trim();
    const password = this.password().trim();
    if (!username || !password) return;

    this.authError.set(null);
    const started = performance.now();

    const request$ =
      this.authMode() === 'register'
        ? this.authService.register(username, password, this.email().trim())
        : this.authService.login(username, password);

    request$.subscribe({
      next: () => {
        this.recordBenchmark(`auth/${this.authMode()}`, started);
        this.authed.set(true);
        this.playerName.set(username);
        this.loadRooms();
      },
      error: (err: HttpErrorResponse) => {
        this.recordBenchmark(`auth/${this.authMode()}`, started);
        this.authError.set(this.extractErrorMessage(err));
      },
    });
  }

  loadRooms(): void {
    const started = performance.now();
    this.roomService.listRooms().subscribe({
      next: (rooms) => {
        this.recordBenchmark('GET /api/room', started);
        this.rooms.set(rooms);
      },
      error: (err: HttpErrorResponse) => {
        this.recordBenchmark('GET /api/room', started);
        this.roomError.set(this.extractErrorMessage(err));
      },
    });
  }

  createRoom(): void {
    const started = performance.now();
    this.roomError.set(null);

    this.roomService.createRoom(this.newRoomMap().trim() || 'map-1').subscribe({
      next: () => {
        this.recordBenchmark('POST /api/room', started);
        this.loadRooms();
      },
      error: (err: HttpErrorResponse) => {
        this.recordBenchmark('POST /api/room', started);
        this.roomError.set(this.extractErrorMessage(err));
      },
    });
  }

  joinRoom(roomId: number): void {
    const started = performance.now();
    this.roomError.set(null);

    this.roomService.joinRoom(roomId).subscribe({
      next: () => {
        this.recordBenchmark(`PUT /api/room/${roomId}/join`, started);
        this.enterLiveGame(roomId);
      },
      error: (err: HttpErrorResponse) => {
        this.recordBenchmark(`PUT /api/room/${roomId}/join`, started);
        this.roomError.set(this.extractErrorMessage(err));
      },
    });
  }

  private enterLiveGame(roomId: number): void {
    const name = this.playerName().trim();
    if (!name) return;

    this.gameService.joinGame(name, roomId).then((accepted) => {
      if (!accepted) {
        this.roomError.set('Ya hay un jugador con ese nombre en esta sala');
        return;
      }

      this.gameService.playerName.set(name);
      this.joined.set(true);
      this.gameService.onPlayerMessage((playerName, message) => {
        this.messages.update((msgs) => [...msgs, { playerName, message }]);
      });
    });
  }

  sendMessage(): void {
    const msg = this.chatMessage().trim();
    if (!msg) return;

    this.gameService.sendMessage(this.playerName(), msg);
    this.chatMessage.set('');
  }

  private recordBenchmark(endpoint: string, startedAt: number): void {
    const ms = Math.round(performance.now() - startedAt);
    this.benchmarks.update((list) => [{ endpoint, ms }, ...list].slice(0, 5));
  }

  private extractErrorMessage(err: HttpErrorResponse): string {
    return err.error?.message ?? 'Ocurrió un error inesperado';
  }
}
