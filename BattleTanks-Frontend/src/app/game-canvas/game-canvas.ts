import {
  Component,
  computed,
  effect,
  ElementRef,
  HostListener,
  inject,
  signal,
  viewChild,
  OnDestroy,
} from '@angular/core';
import { GameService } from '../game.service';
import { GameStore } from '../store/game.store';
import { MapStore } from '../store/map.store';
import { BulletsStore } from '../store/bullet.store';
import { PowerUpsStore } from '../store/power-up.store';
import { ChatStore } from '../store/chat.store';
import { LatencyStore } from '../store/latency.store';
import { RoomService } from '../room.service';
import { MqttPowerUpEventsStore } from '../store/mqtt-power-up-events.store';
import { UpperCasePipe } from '@angular/common';
import { TankHud } from '../tank-hud/tank-hud';
import { drawTank } from './draw-tank';

const GAME_OVER_AUTO_LEAVE_MS = 6_000;

const POWER_UP_COLORS: Record<string, string> = {
  AmmoBoost: '#ffd60a',
  HealthRegen: '#38b000',
  Invulnerability: '#00b4d8',
};

const POWER_UP_LABELS: Record<string, string> = {
  AmmoBoost: 'A',
  HealthRegen: 'H',
  Invulnerability: 'I',
};

@Component({
  selector: 'app-game-canvas',
  imports: [TankHud, UpperCasePipe],
  templateUrl: './game-canvas.html',
  styleUrl: './game-canvas.scss',
})
export class GameCanvas implements OnDestroy {
  private readonly canvasRef = viewChild<ElementRef<HTMLCanvasElement>>('gameCanvas');
  readonly store = inject(GameStore);
  readonly bulletsStore = inject(BulletsStore);
  readonly powerUpsStore = inject(PowerUpsStore);
  readonly chatStore = inject(ChatStore);
  readonly latencyStore = inject(LatencyStore);
  readonly mqttPowerUpEventsStore = inject(MqttPowerUpEventsStore);
  readonly chatMessage = signal('');
  readonly gameService = inject(GameService);
  private readonly mapStore = inject(MapStore);
  private readonly roomService = inject(RoomService);
  private gameOverTimeoutId: ReturnType<typeof setTimeout> | null = null;

  readonly sortedFinalScores = computed(() =>
    [...(this.store.finalScores() ?? [])].sort((a, b) => b.score - a.score),
  );

  constructor() {
    effect(() => {
      this.draw();
    });

    effect(() => {
      if (this.store.winnerPlayerName() && this.gameOverTimeoutId === null) {
        this.gameOverTimeoutId = setTimeout(() => this.leaveGame(), GAME_OVER_AUTO_LEAVE_MS);
      }
    });
  }

  ngOnDestroy(): void {
    if (this.gameOverTimeoutId !== null) {
      clearTimeout(this.gameOverTimeoutId);
      this.gameOverTimeoutId = null;
    }
    this.leaveGame();
  }

  @HostListener('window:beforeunload')
  onBeforeUnload(): void {
    this.leaveGame();
  }

  leaveGame(): void {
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
    this.latencyStore.reset();
  }

  async sendMessage(): Promise<void> {
    if (await this.gameService.sendMessage(this.chatMessage())) {
      this.chatMessage.set('');
    }
  }

  describeMqttEvent(event: {
    eventType: string;
    playerName?: string | null;
    type?: string | null;
    ownerPlayerName?: string | null;
    hitPlayerName?: string | null;
    remainingHealth?: number | null;
    message?: string | null;
    x: number | null;
    y: number | null;
  }): string {
    switch (event.eventType) {
      case 'chat.message':
        return `${event.playerName}: ${event.message}`;
      case 'power-up.spawned':
        return `Power-up ${event.type} apareció en (${event.x}, ${event.y}).`;
      case 'power-up.collected':
        return `${event.playerName} recogió el power-up ${event.type}.`;
      case 'power-up.effect-ended':
        return `Terminó el efecto ${event.type} de ${event.playerName}.`;
      case 'tank.destroyed':
        return `${event.ownerPlayerName} destruyó a ${event.hitPlayerName} en (${event.x}, ${event.y}).`;
      case 'tank.hit':
        return `${event.ownerPlayerName} impactó a ${event.hitPlayerName}; salud restante: ${event.remainingHealth}.`;
      default:
        return 'Evento de juego confirmado.';
    }
  }

  private draw(): void {
    const canvas = this.canvasRef()?.nativeElement;
    if (!canvas) return;

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const w = canvas.width;
    const h = canvas.height;

    ctx.fillStyle = '#2d5a27';
    ctx.fillRect(0, 0, w, h);

    ctx.strokeStyle = '#3a7a33';
    ctx.lineWidth = 1;
    for (let x = 0; x <= w; x += 40) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, h);
      ctx.stroke();
    }
    for (let y = 0; y <= h; y += 40) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(w, y);
      ctx.stroke();
    }

    for (const [y, row] of this.mapStore.cells().entries()) {
      for (const [x, cell] of row.entries()) {
        if (cell === 0) continue;
        const px = x * 40;
        const py = y * 40;

        if (cell === 1) {
          ctx.fillStyle = '#343a40';
          ctx.fillRect(px, py, 40, 40);
          ctx.strokeStyle = '#6c757d';
          ctx.lineWidth = 2;
          ctx.strokeRect(px + 2, py + 2, 36, 36);
          ctx.fillStyle = '#ced4da';
          ctx.fillRect(px + 5, py + 5, 3, 3);
          ctx.fillRect(px + 32, py + 5, 3, 3);
          ctx.fillRect(px + 5, py + 32, 3, 3);
          ctx.fillRect(px + 32, py + 32, 3, 3);
        } else {
          ctx.fillStyle = '#9d0208';
          ctx.fillRect(px, py, 40, 40);
          ctx.strokeStyle = '#370617';
          ctx.lineWidth = 1;
          ctx.strokeRect(px, py, 40, 40);

          ctx.strokeStyle = '#181a26';
          ctx.beginPath();
          ctx.moveTo(px, py + 13);
          ctx.lineTo(px + 40, py + 13);
          ctx.moveTo(px, py + 26);
          ctx.lineTo(px + 40, py + 26);
          ctx.moveTo(px + 20, py);
          ctx.lineTo(px + 20, py + 13);
          ctx.moveTo(px + 10, py + 13);
          ctx.lineTo(px + 10, py + 26);
          ctx.moveTo(px + 30, py + 13);
          ctx.lineTo(px + 30, py + 26);
          ctx.moveTo(px + 20, py + 26);
          ctx.lineTo(px + 20, py + 40);
          ctx.stroke();
        }
      }
    }

    for (const powerUp of this.powerUpsStore.powerUps()) {
      const px = powerUp.x * 40;
      const py = powerUp.y * 40;

      ctx.beginPath();
      ctx.arc(px + 20, py + 20, 12, 0, Math.PI * 2);
      ctx.fillStyle = POWER_UP_COLORS[powerUp.type] ?? '#ffffff';
      ctx.fill();
      ctx.strokeStyle = '#000';
      ctx.lineWidth = 2;
      ctx.stroke();

      ctx.fillStyle = '#000000';
      ctx.font = 'bold 11px monospace';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(POWER_UP_LABELS[powerUp.type] ?? '?', px + 20, py + 20);
      ctx.textBaseline = 'alphabetic';
    }

    const now = Date.now();
    for (const player of this.store.players()) {
      drawTank(ctx, player, now);
    }

    for (const bullet of this.bulletsStore.bullets()) {
      const bx = bullet.x * 40 + 17;
      const by = bullet.y * 40 + 17;
      ctx.save();
      ctx.fillStyle = '#ffea00';
      ctx.shadowColor = '#ff5400';
      ctx.shadowBlur = 8;
      ctx.fillRect(bx, by, 6, 6);
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(bx + 1, by + 1, 4, 4);
      ctx.restore();
    }
  }

  @HostListener('document:keydown', ['$event'])
  handleKeyDown(event: KeyboardEvent): void {
    if ((event.target as HTMLElement | null)?.tagName === 'INPUT') {
      return;
    }

    const map: Record<string, string> = {
      ArrowUp: 'up',
      ArrowDown: 'down',
      ArrowLeft: 'left',
      ArrowRight: 'right',
      w: 'up',
      s: 'down',
      a: 'left',
      d: 'right',
    };

    const direction = map[event.key];

    if (direction) {
      this.latencyStore.markMoveSent();
      this.gameService.sendMove(this.gameService.playerName(), direction);
    } else if (event.code === 'Space') {
      event.preventDefault();
      this.latencyStore.markShootSent();
      this.gameService.sendShoot(this.gameService.playerName());
    }
  }
}
