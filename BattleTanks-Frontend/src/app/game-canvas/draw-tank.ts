import { Player } from '../store/game.store';

const DIRECTION_VECTORS: Record<string, [number, number]> = {
  up: [0, -1],
  down: [0, 1],
  left: [-1, 0],
  right: [1, 0],
};

const TANK_PALETTES = [
  { main: '#ff9e00', accent: '#ff5400', dark: '#9d0208', tread: '#2b2d42' }, // Gold / Lava (Player 1)
  { main: '#00b4d8', accent: '#0077b6', dark: '#03045e', tread: '#2b2d42' }, // Neon Cyan (Player 2)
  { main: '#38b000', accent: '#007200', dark: '#004b23', tread: '#2b2d42' }, // Neon Green (Player 3)
  { main: '#d90429', accent: '#99001a', dark: '#590d22', tread: '#2b2d42' }, // Crimson (Player 4)
];

function getPlayerPalette(name: string) {
  let hash = 0;
  for (let i = 0; i < name.length; i++) {
    hash = name.charCodeAt(i) + ((hash << 5) - hash);
  }
  const index = Math.abs(hash) % TANK_PALETTES.length;
  return TANK_PALETTES[index];
}

function isBuffActive(expiresAt: string | null, now: number): boolean {
  if (!expiresAt) return false;
  return new Date(expiresAt).getTime() > now;
}

/**
 * Draws an authentic 800x600 retro arcade tank with treads, hull, turret,
 * directional cannon, and buff auras.
 */
export function drawTank(ctx: CanvasRenderingContext2D, player: Player, now: number): void {
  const px = player.x * 40;
  const py = player.y * 40;
  const palette = getPlayerPalette(player.name);

  const isInvuln = isBuffActive(player.invulnerabilityExpiresAt, now);
  const isAmmoBoost = isBuffActive(player.ammoBoostExpiresAt, now);

  // Active Buff Energy Aura
  if (isInvuln || isAmmoBoost) {
    ctx.save();
    ctx.beginPath();
    ctx.arc(px + 20, py + 20, 24, 0, Math.PI * 2);
    ctx.strokeStyle = isInvuln ? '#00f0ff' : '#ffea00';
    ctx.lineWidth = 3;
    ctx.shadowColor = isInvuln ? '#00f0ff' : '#ffea00';
    ctx.shadowBlur = 12;
    ctx.stroke();
    ctx.restore();
  }

  // Tread details based on tank orientation
  const isVertical = player.direction === 'up' || player.direction === 'down';

  ctx.fillStyle = palette.tread;
  ctx.strokeStyle = '#000000';
  ctx.lineWidth = 1;

  if (isVertical) {
    // Left & Right Treads
    ctx.fillRect(px + 3, py + 3, 7, 34);
    ctx.strokeRect(px + 3, py + 3, 7, 34);
    ctx.fillRect(px + 30, py + 3, 7, 34);
    ctx.strokeRect(px + 30, py + 3, 7, 34);

    // Tread lines
    ctx.fillStyle = '#1c1e2b';
    for (let ty = py + 6; ty < py + 34; ty += 6) {
      ctx.fillRect(px + 3, ty, 7, 2);
      ctx.fillRect(px + 30, ty, 7, 2);
    }
  } else {
    // Top & Bottom Treads
    ctx.fillRect(px + 3, py + 3, 34, 7);
    ctx.strokeRect(px + 3, py + 3, 34, 7);
    ctx.fillRect(px + 3, py + 30, 34, 7);
    ctx.strokeRect(px + 3, py + 30, 34, 7);

    // Tread lines
    ctx.fillStyle = '#1c1e2b';
    for (let tx = px + 6; tx < px + 34; tx += 6) {
      ctx.fillRect(tx, py + 3, 2, 7);
      ctx.fillRect(tx, py + 30, 2, 7);
    }
  }

  // Main Tank Hull
  ctx.fillStyle = palette.main;
  ctx.fillRect(px + 8, py + 8, 24, 24);
  ctx.strokeStyle = palette.dark;
  ctx.lineWidth = 2;
  ctx.strokeRect(px + 8, py + 8, 24, 24);

  // Turret Center Dome
  ctx.fillStyle = palette.accent;
  ctx.beginPath();
  ctx.arc(px + 20, py + 20, 7, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = palette.dark;
  ctx.lineWidth = 1.5;
  ctx.stroke();

  // Cannon Barrel
  const barrelLength = 14;
  const [dx, dy] = DIRECTION_VECTORS[player.direction] || [0, -1];

  ctx.beginPath();
  ctx.moveTo(px + 20, py + 20);
  ctx.lineTo(px + 20 + dx * barrelLength, py + 20 + dy * barrelLength);
  ctx.strokeStyle = '#222533';
  ctx.lineWidth = 5;
  ctx.stroke();

  ctx.beginPath();
  ctx.moveTo(px + 20, py + 20);
  ctx.lineTo(px + 20 + dx * (barrelLength - 1), py + 20 + dy * (barrelLength - 1));
  ctx.strokeStyle = palette.accent;
  ctx.lineWidth = 3;
  ctx.stroke();

  // Player Name Tag
  ctx.font = 'bold 10px "Chakra Petch", monospace';
  ctx.textAlign = 'center';
  ctx.fillStyle = '#000000';
  ctx.fillText(player.name, px + 21, py - 6);
  ctx.fillStyle = '#ffffff';
  ctx.fillText(player.name, px + 20, py - 7);
}
