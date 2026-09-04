import { Player } from '../store/game.store';

const DIRECTION_VECTORS: Record<string, [number, number]> = {
  up: [0, -1],
  down: [0, 1],
  left: [-1, 0],
  right: [1, 0],
};

function isBuffActive(expiresAt: string | null, now: number): boolean {
  if (!expiresAt) return false;
  return new Date(expiresAt).getTime() > now;
}

/**
 * Draws one tank on the canvas. Today it's a plain colored rectangle; swapping
 * to a sprite image later only means changing the body drawn here (e.g.
 * ctx.drawImage(sprite, px, py, 40, 40) instead of ctx.fillRect), the render
 * loop that calls this for every player doesn't need to change at all.
 */
export function drawTank(ctx: CanvasRenderingContext2D, player: Player, now: number): void {
  const px = player.x * 40;
  const py = player.y * 40;

  const hasActiveBuff =
    isBuffActive(player.ammoBoostExpiresAt, now) || isBuffActive(player.invulnerabilityExpiresAt, now);

  if (hasActiveBuff) {
    ctx.beginPath();
    ctx.arc(px + 20, py + 20, 22, 0, Math.PI * 2);
    ctx.strokeStyle = isBuffActive(player.invulnerabilityExpiresAt, now) ? '#00b4d8' : '#ffd60a';
    ctx.lineWidth = 3;
    ctx.stroke();
  }

  ctx.fillStyle = '#e85d04';
  ctx.fillRect(px + 4, py + 4, 32, 32);

  ctx.strokeStyle = '#b04400';
  ctx.lineWidth = 2;

  const barrelLength = 12;
  const [dx, dy] = DIRECTION_VECTORS[player.direction];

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
