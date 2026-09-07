import {
  ChangeDetectionStrategy,
  Component,
  signal,
  inject,
  computed,
  effect,
  OnDestroy,
  HostListener,
} from '@angular/core';
import { RouterLink } from '@angular/router';
import { HttpErrorResponse } from '@angular/common/http';
import { KEYCLOAK_EVENT_SIGNAL } from 'keycloak-angular';
import { GameService } from '../game.service';
import { GameStore } from '../store/game.store';
import { BulletsStore } from '../store/bullet.store';
import { MapStore } from '../store/map.store';
import { PowerUpsStore } from '../store/power-up.store';
import { ChatStore } from '../store/chat.store';
import { AuthService } from '../auth.service';
import { RoomService, Room } from '../room.service';

interface Benchmark {
  endpoint: string;
  ms: number;
}

@Component({
  selector: 'app-waiting-room',
  imports: [RouterLink],
  templateUrl: './waiting-room.html',
  styleUrl: './waiting-room.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class WaitingRoom implements OnDestroy {
  private readonly gameService = inject(GameService);
  private readonly authService = inject(AuthService);
  private readonly roomService = inject(RoomService);
  private readonly keycloakEvent = inject(KEYCLOAK_EVENT_SIGNAL);
  private readonly bulletsStore = inject(BulletsStore);
  private readonly mapStore = inject(MapStore);
  private readonly powerUpsStore = inject(PowerUpsStore);
  readonly chatStore = inject(ChatStore);
  readonly store = inject(GameStore);

  readonly authed = computed(() => {
    this.keycloakEvent();
    return this.authService.isLoggedIn();
  });

  readonly playerName = computed(() => this.authService.getUsername() ?? '');

  readonly joined = signal(false);
  readonly chatMessage = signal('');
  readonly rooms = signal<Room[]>([]);
  readonly roomError = signal<string | null>(null);
  readonly newRoomMap = signal('map-1');

  readonly benchmarks = signal<Benchmark[]>([]);
  private latestRoomRequest = 0;

  constructor() {
    effect((onCleanup) => {
      if (!this.authed() || this.joined()) {
        return;
      }

      this.loadRooms();
      const pollId = window.setInterval(() => this.loadRooms(), 5_000);
      onCleanup(() => window.clearInterval(pollId));
    });
  }

  login(): void {
    this.authService.login();
  }

  loadRooms(): void {
    const started = performance.now();
    const requestId = ++this.latestRoomRequest;
    this.roomService.listRooms().subscribe({
      next: (rooms) => {
        if (requestId !== this.latestRoomRequest) return;
        this.recordBenchmark('GET /api/room', started);
        this.rooms.set(rooms);
        this.roomError.set(null);
      },
      error: (err: HttpErrorResponse) => {
        if (requestId !== this.latestRoomRequest) return;
        this.recordBenchmark('GET /api/room', started);
        this.roomError.set(this.extractErrorMessage(err));
      },
    });
  }

  createRoom(): void {
    const started = performance.now();
    this.roomError.set(null);

    this.roomService.createRoom(this.newRoomMap().trim() || 'map-1').subscribe({
      next: (room) => {
        this.recordBenchmark('POST /api/room', started);
        this.enterLiveGame(room.id);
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
    const name = this.playerName();
    if (!name) return;

    this.gameService.joinGame(name, roomId).then((accepted) => {
      if (!accepted) {
        this.roomError.set('Ya hay un jugador con ese nombre en esta sala');
        return;
      }

      this.gameService.playerName.set(name);
      this.joined.set(true);
    });
  }

  ngOnDestroy(): void {
    if (this.joined() && !this.store.gameStarted()) {
      this.leaveWaitingRoom();
    }
  }

  @HostListener('window:beforeunload')
  onBeforeUnload(): void {
    if (this.joined() && !this.store.gameStarted()) {
      this.leaveWaitingRoom();
    }
  }

  leaveWaitingRoom(): void {
    const roomId = this.gameService.getCurrentRoomId();
    if (roomId !== null) {
      this.roomService.leaveRoom(roomId).subscribe();
    }

    this.gameService.leaveGame();
    this.store.reset();
    this.bulletsStore.reset();
    this.mapStore.reset();
    this.powerUpsStore.reset();
    this.chatStore.reset();
    this.joined.set(false);
    this.loadRooms();
  }

  async sendMessage(): Promise<void> {
    if (await this.gameService.sendMessage(this.chatMessage())) {
      this.chatMessage.set('');
    }
  }

  private recordBenchmark(endpoint: string, startedAt: number): void {
    const ms = Math.round(performance.now() - startedAt);
    this.benchmarks.update((list) => [{ endpoint, ms }, ...list].slice(0, 5));
  }

  private extractErrorMessage(err: HttpErrorResponse): string {
    return err.error?.message ?? 'Ocurrió un error inesperado';
  }
}
