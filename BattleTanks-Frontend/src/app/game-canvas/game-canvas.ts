import {
  Component,
  effect,
  ElementRef,
  HostListener,
  inject,
  signal,
  viewChild,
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
  imports: [],
  templateUrl: './game-canvas.html',
  styleUrl: './game-canvas.scss',
})
export class GameCanvas {
  private readonly canvasRef = viewChild<ElementRef<HTMLCanvasElement>>('gameCanvas');
  readonly store = inject(GameStore);
  readonly bulletsStore = inject(BulletsStore);
  readonly powerUpsStore = inject(PowerUpsStore);
  readonly chatStore = inject(ChatStore);
  readonly latencyStore = inject(LatencyStore);
  readonly mqttPowerUpEventsStore = inject(MqttPowerUpEventsStore);
  readonly chatMessage = signal('');
  private readonly gameService = inject(GameService);
  private readonly mapStore = inject(MapStore);
  private readonly roomService = inject(RoomService);

  constructor() {
    effect(() => {
      this.draw();
    });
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
    x: number | null;
    y: number | null;
  }): string {
    switch (event.eventType) {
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

    //walls
    for (const [y, row] of this.mapStore.cells().entries()) {
      for (const [x, cell] of row.entries()) {
        if (cell === 0) continue;
        const px = x * 40;
        const py = y * 40;
        ctx.fillStyle = cell === 1 ? '#666666' : '#a1662f';
        ctx.fillRect(px, py, 40, 40);
        ctx.strokeStyle = '#000';
        ctx.strokeRect(px, py, 40, 40);
      }
    }

    // Power-ups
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

    // Players
    const now = Date.now();
    for (const player of this.store.players()) {
      const px = player.x * 40;
      const py = player.y * 40;

      const hasActiveBuff =
        this.isBuffActive(player.ammoBoostExpiresAt, now) ||
        this.isBuffActive(player.invulnerabilityExpiresAt, now);

      if (hasActiveBuff) {
        ctx.beginPath();
        ctx.arc(px + 20, py + 20, 22, 0, Math.PI * 2);
        ctx.strokeStyle = this.isBuffActive(player.invulnerabilityExpiresAt, now)
          ? '#00b4d8'
          : '#ffd60a';
        ctx.lineWidth = 3;
        ctx.stroke();
      }

      ctx.fillStyle = '#e85d04';
      ctx.fillRect(px + 4, py + 4, 32, 32);

      ctx.strokeStyle = '#b04400';
      ctx.lineWidth = 2;

      //canon
      const barrelLength = 12;
      const dirVectors: Record<string, [number, number]> = {
        up: [0, -1],
        down: [0, 1],
        left: [-1, 0],
        right: [1, 0],
      };
      const [dx, dy] = dirVectors[player.direction];

      ctx.beginPath();
      ctx.moveTo(px + 20, py + 20);
      ctx.lineTo(px + 20 + dx * barrelLength, py + 20 + dy * barrelLength);
      ctx.strokeStyle = '#b04400';
      ctx.lineWidth = 4;
      ctx.stroke();

      ctx.fillStyle = '#ffffff';
      ctx.font = '10px monospace';
      ctx.textAlign = 'center';
      ctx.fillText(player.name, px + 20, py - 12);
    }

    // Bullets
    for (const bullet of this.bulletsStore.bullets()) {
      ctx.fillStyle = '#ffff00';
      ctx.fillRect(bullet.x * 40 + 17, bullet.y * 40 + 17, 6, 6);
    }
  }

  private isBuffActive(expiresAt: string | null, now: number): boolean {
    if (!expiresAt) return false;
    return new Date(expiresAt).getTime() > now;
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
