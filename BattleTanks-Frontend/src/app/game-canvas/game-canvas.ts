import { Component, effect, ElementRef, HostListener, inject, viewChild } from '@angular/core';
import { GameService } from '../game.service';
import { GameStore } from '../store/game.store';

@Component({
  selector: 'app-game-canvas',
  imports: [],
  templateUrl: './game-canvas.html',
  styleUrl: './game-canvas.scss',
})
export class GameCanvas {
  private readonly canvasRef = viewChild<ElementRef<HTMLCanvasElement>>('gameCanvas');
  readonly store = inject(GameStore);
  private readonly gameService = inject(GameService);

  constructor() {
    effect(() => {
      this.draw();
    });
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

    for (const player of this.store.players()) {
      const px = player.x * 40;
      const py = player.y * 40;

      ctx.fillStyle = '#e85d04';
      ctx.fillRect(px + 4, py + 4, 32, 32);

      ctx.strokeStyle = '#b04400';
      ctx.lineWidth = 2;
      ctx.strokeRect(px + 4, py + 4, 32, 32);

      ctx.beginPath();
      ctx.moveTo(px + 20, py + 4);
      ctx.lineTo(px + 20, py - 8);
      ctx.strokeStyle = '#b04400';
      ctx.lineWidth = 4;
      ctx.stroke();

      ctx.fillStyle = '#ffffff';
      ctx.font = '10px monospace';
      ctx.textAlign = 'center';
      ctx.fillText(player.name, px + 20, py - 12);
    }
  }

  @HostListener('document:keydown', ['$event'])
  handleKeyDown(event: KeyboardEvent): void {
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
      this.gameService.sendMove(this.gameService.playerName(), direction);
    }else if(event.key === 'e' || event.key === 'E'  ){
      this.store.addScore(this.gameService.playerName(), 10);
    }
  }
}
