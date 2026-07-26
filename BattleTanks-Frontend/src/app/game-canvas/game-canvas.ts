import { Component, effect, ElementRef, HostListener, inject, viewChild } from '@angular/core';
import { GameService } from '../game.service';
import { GameStore } from '../store/game.store';
import { MapStore } from '../store/map.store';
import { BulletsStore } from '../store/bullet.store';

@Component({
  selector: 'app-game-canvas',
  imports: [],
  templateUrl: './game-canvas.html',
  styleUrl: './game-canvas.scss',
})
export class GameCanvas {
  private readonly canvasRef = viewChild<ElementRef<HTMLCanvasElement>>('gameCanvas');
  readonly store = inject(GameStore);
  readonly bulletsStore = inject(BulletsStore)
  private readonly gameService = inject(GameService);
  private readonly mapStore = inject(MapStore);

  constructor() {
    effect(() => {
      this.draw();
    });
    setInterval(() => this.tickBullets(), 150);
    setInterval(() => this.store.regenAmmo(), 2000);
  }

  private tickBullets(): void {
    const myName = this.gameService.playerName();
    const dirVectors: Record<string, [number, number]> = {
      up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0],
    };

    for (const bullet of this.bulletsStore.bullets()) {
      if (bullet.ownerPlayerName !== myName) continue;

      const [dx, dy] = dirVectors[bullet.direction];
      const nx = bullet.x + dx;
      const ny = bullet.y + dy;
      const cell = this.mapStore.cells()[ny]?.[nx];

      if (cell === undefined || cell === 1) {
        this.bulletsStore.removeBullet(bullet.id);
        this.gameService.removeBulletRemote(bullet.id);
        continue;
      }
      if (cell === 2) {
        this.mapStore.destroyBlock(nx, ny);
        this.gameService.destroyBlock(nx, ny);
        this.store.addScore(bullet.ownerPlayerName, 10);
        this.gameService.updateScoreRemote(bullet.ownerPlayerName, 10);
        this.bulletsStore.removeBullet(bullet.id);
        this.gameService.removeBulletRemote(bullet.id);
        continue;
      }

      const hitTank = this.store.players().find(
        p => p.x === nx && p.y === ny && p.name !== bullet.ownerPlayerName
      );
      if (hitTank) {
        const isKill = hitTank.health - 1 <= 0;
        this.store.damageTank(hitTank.name, 1);
        this.gameService.tankHit(hitTank.name, 1);
        if (isKill) {
          this.store.addScore(bullet.ownerPlayerName, 50);
          this.gameService.updateScoreRemote(bullet.ownerPlayerName, 50);
        }
        this.bulletsStore.removeBullet(bullet.id);
        this.gameService.removeBulletRemote(bullet.id);
        continue;
      }

      this.bulletsStore.updateBullet(bullet.id, nx, ny);
      this.gameService.moveBullet(bullet.id, nx, ny);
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

    // Players
    for (const player of this.store.players()) {
      const px = player.x * 40;
      const py = player.y * 40;

      ctx.fillStyle = '#e85d04';
      ctx.fillRect(px + 4, py + 4, 32, 32);

      ctx.strokeStyle = '#b04400';
      ctx.lineWidth = 2;
      
      //canon
      const barrelLength = 12;
      const dirVectors: Record<string, [number, number]> = {
        up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0],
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

  private canMoveTo(x: number, y: number): boolean {
    const cell = this.mapStore.cells()[y]?.[x];
    if (cell === undefined || cell === 1 || cell === 2) return false;
    return !this.store.players().some(p => p.x === x && p.y === y);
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
      const me = this.store.players().find(p => p.name === this.gameService.playerName());
      if (!me) return;
      const [dx, dy] = { up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0] }[direction as 'up'|'down'|'left'|'right'];
      if (this.canMoveTo(me.x + dx, me.y + dy)) {
        this.gameService.sendMove(this.gameService.playerName(), direction);
      }
    }  else if (event.code === 'Space') {
      event.preventDefault();
      const me = this.store.players().find(p => p.name === this.gameService.playerName());
      if (me && me.ammo > 0) {
        const bulletId = crypto.randomUUID();
        this.bulletsStore.addBullet({
          id: bulletId,
          ownerPlayerName: me.name,
          x: me.x,
          y: me.y,
          direction: me.direction,
        });
        this.gameService.spawnBullet(bulletId, me.name, me.x, me.y, me.direction);
        this.store.useAmmo(me.name);
        this.gameService.useAmmoRemote(me.name);
      }
    }
  }
}