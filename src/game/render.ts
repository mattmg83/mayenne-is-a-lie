import { ENEMIES, TOWERS, type TowerType } from './content';
import type { Effect, Enemy, Game } from './engine';
import {
  CHATEAU_GONTIER, CITIES, EVRON, LAND_OUTLINE, LANES, LAVAL, MAYENNE_OUTLINE, MAYENNE_TOWN, SLOTS, WORLD,
  type Lane, type Point,
} from './map';

// The map is a paper document, so it keeps its own fixed palette instead of
// following the page theme.
const INK = '#23282d';
const PAPER = '#e5e1d6';
const PAPER_DARK = '#cfc9b9';
const BLANK = '#fbfaf6';
const SEA = '#b9c3c6';
const RED = '#c22626';
const YELLOW = '#f5bd1f';
const GREEN = '#9db58a';
const MONO = 'ui-monospace, SFMono-Regular, Menlo, Consolas, monospace';

type Ctx = CanvasRenderingContext2D;

const trace = (ctx: Ctx, points: Point[], close = false) => {
  ctx.beginPath();
  points.forEach(({ x, y }, i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
  if (close) ctx.closePath();
};

const label = (ctx: Ctx, text: string, x: number, y: number, size = 13, align: CanvasTextAlign = 'center') => {
  ctx.font = `600 ${size}px ${MONO}`;
  ctx.textAlign = align;
  ctx.fillText(text, x, y);
};

const drawRoad = (ctx: Ctx, lane: Lane) => {
  ctx.lineCap = 'butt';
  ctx.lineJoin = 'round';
  trace(ctx, lane.points);
  if (lane.id === 'rail') {
    ctx.strokeStyle = INK;
    ctx.lineWidth = 9;
    ctx.stroke();
    ctx.strokeStyle = PAPER;
    ctx.lineWidth = 5;
    ctx.setLineDash([12, 12]);
    ctx.stroke();
    ctx.setLineDash([]);
    return;
  }
  ctx.strokeStyle = '#8f8a7c';
  ctx.lineWidth = 28;
  ctx.stroke();
  ctx.strokeStyle = '#f3efe4';
  ctx.lineWidth = 23;
  ctx.stroke();
};

const drawTownDot = (ctx: Ctx, { x, y }: Point, name: string) => {
  ctx.fillStyle = INK;
  ctx.beginPath();
  ctx.arc(x, y, 5, 0, Math.PI * 2);
  ctx.fill();
  label(ctx, name, x, y - 10, 12);
};

// The department is drawn in stages as the State's version gains credibility.
const drawMayenne = (ctx: Ctx, existence: number) => {
  trace(ctx, MAYENNE_OUTLINE, true);
  ctx.fillStyle = BLANK;
  ctx.fill();
  ctx.save();
  ctx.globalAlpha = existence / 100;
  ctx.fillStyle = GREEN;
  ctx.fill();
  ctx.restore();
  ctx.strokeStyle = existence >= 100 ? INK : '#9a9484';
  ctx.lineWidth = existence >= 100 ? 3 : 1.5;
  ctx.setLineDash(existence >= 100 ? [] : [5, 6]);
  ctx.stroke();
  ctx.setLineDash([]);

  if (existence >= 20) {
    trace(ctx, [{ x: 277, y: 383 }, LAVAL, EVRON, { x: 438, y: 372 }]);
    ctx.strokeStyle = YELLOW;
    ctx.lineWidth = 5;
    ctx.stroke();
  }
  if (existence >= 40) drawTownDot(ctx, LAVAL, 'Laval');
  if (existence >= 60) drawTownDot(ctx, MAYENNE_TOWN, 'Mayenne');
  if (existence >= 80) drawTownDot(ctx, CHATEAU_GONTIER, 'Ch.-Gontier');
  if (existence < 20) {
    ctx.fillStyle = '#8b8676';
    label(ctx, 'AUCUNE DONNÉE', 368, 358, 15);
  }
};

const drawMap = (ctx: Ctx, existence: number) => {
  ctx.fillStyle = SEA;
  ctx.fillRect(0, 0, WORLD, WORLD);
  trace(ctx, LAND_OUTLINE, true);
  ctx.fillStyle = PAPER;
  ctx.fill();
  ctx.strokeStyle = '#7f8a8d';
  ctx.lineWidth = 2;
  ctx.stroke();

  ctx.strokeStyle = 'rgba(35, 40, 45, 0.07)';
  ctx.lineWidth = 1;
  for (let i = 60; i < WORLD; i += 60) {
    trace(ctx, [{ x: i, y: 0 }, { x: i, y: WORLD }]);
    ctx.stroke();
    trace(ctx, [{ x: 0, y: i }, { x: WORLD, y: i }]);
    ctx.stroke();
  }

  drawRoad(ctx, LANES.rail);
  drawRoad(ctx, LANES.bretagne);
  drawRoad(ctx, LANES.paris);
  drawMayenne(ctx, existence);

  for (const { name, x, y } of CITIES) {
    ctx.fillStyle = INK;
    ctx.fillRect(x - 4, y - 4, 8, 8);
    ctx.lineWidth = 4;
    ctx.strokeStyle = PAPER;
    ctx.font = `600 14px ${MONO}`;
    ctx.textAlign = 'center';
    ctx.strokeText(name, x, y + 22);
    label(ctx, name, x, y + 22, 14);
  }
};

const drawPerson = (ctx: Ctx, size: number, body: string) => {
  ctx.fillStyle = body;
  ctx.strokeStyle = INK;
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(-size * 0.75, size);
  ctx.quadraticCurveTo(-size * 0.75, -size * 0.1, 0, -size * 0.1);
  ctx.quadraticCurveTo(size * 0.75, -size * 0.1, size * 0.75, size);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#f0d9c0';
  ctx.beginPath();
  ctx.arc(0, -size * 0.55, size * 0.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
};

const drawEnemy = (ctx: Ctx, enemy: Enemy) => {
  const { radius } = ENEMIES[enemy.type];
  ctx.save();
  ctx.translate(enemy.x, enemy.y);
  const bob = Math.sin(enemy.distance * 0.25) * 1.5;

  switch (enemy.type) {
    case 'habitant':
      ctx.translate(0, bob);
      drawPerson(ctx, radius, '#5d7f9c');
      break;
    case 'invite':
      ctx.translate(0, bob);
      drawPerson(ctx, radius, '#b98ab0');
      break;
    case 'agent':
      ctx.translate(0, bob);
      drawPerson(ctx, radius + 1, '#33383d');
      ctx.fillStyle = INK;
      ctx.fillRect(-11, -13, 22, 3);
      ctx.fillRect(-6.5, -20, 13, 8);
      break;
    case 'photo':
      ctx.rotate(Math.sin(enemy.distance * 0.08) * 0.12);
      ctx.fillStyle = '#ffffff';
      ctx.strokeStyle = INK;
      ctx.lineWidth = 1.5;
      ctx.fillRect(-14, -16, 28, 33);
      ctx.strokeRect(-14, -16, 28, 33);
      ctx.fillStyle = '#a9c4cf';
      ctx.fillRect(-11, -13, 22, 21);
      ctx.save();
      ctx.beginPath();
      ctx.rect(-11, -13, 22, 21);
      ctx.clip();
      ctx.translate(-5, 2);
      drawPerson(ctx, 7, INK);
      ctx.translate(10, 0);
      drawPerson(ctx, 7, '#ffffff');
      ctx.restore();
      break;
    case 'tgv':
      ctx.rotate(enemy.angle);
      ctx.fillStyle = '#dfe3e6';
      ctx.strokeStyle = INK;
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(-30, -8);
      ctx.lineTo(12, -8);
      ctx.quadraticCurveTo(28, -6, 32, 0);
      ctx.quadraticCurveTo(28, 6, 12, 8);
      ctx.lineTo(-30, 8);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#2f5d8a';
      ctx.fillRect(-29, -3, 40, 6);
      ctx.fillStyle = INK;
      ctx.fillRect(14, -4, 6, 8);
      break;
    case 'festival':
      ctx.strokeStyle = INK;
      ctx.lineWidth = 2;
      ctx.fillStyle = INK;
      ctx.fillRect(-30, 14, 60, 10);
      for (let i = 0; i < 6; i++) {
        ctx.fillStyle = i % 2 ? '#ffffff' : RED;
        ctx.beginPath();
        ctx.moveTo(0, -34);
        ctx.lineTo(-30 + i * 10, 14);
        ctx.lineTo(-20 + i * 10, 14);
        ctx.closePath();
        ctx.fill();
      }
      trace(ctx, [{ x: 0, y: -34 }, { x: -30, y: 14 }, { x: 30, y: 14 }], true);
      ctx.stroke();
      ctx.fillStyle = YELLOW;
      ctx.beginPath();
      ctx.moveTo(0, -46);
      ctx.lineTo(14, -41);
      ctx.lineTo(0, -35);
      ctx.fill();
      break;
  }
  ctx.restore();

  if (enemy.slowed) {
    ctx.strokeStyle = '#2f6f9f';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.ellipse(enemy.x, enemy.y + radius + 2, radius, 4, 0, 0, Math.PI * 2);
    ctx.stroke();
  }
  if (enemy.hp < enemy.maxHp) {
    const width = Math.max(18, radius * 2);
    const top = enemy.y - radius - (enemy.type === 'festival' ? 26 : 12);
    ctx.fillStyle = INK;
    ctx.fillRect(enemy.x - width / 2 - 1, top - 1, width + 2, 5);
    ctx.fillStyle = RED;
    ctx.fillRect(enemy.x - width / 2, top, width * Math.max(0, enemy.hp / enemy.maxHp), 3);
  }
};

/** Draws a tower centred on the origin, about 50 units wide. Also used for the shop icons. */
export const drawTower = (ctx: Ctx, type: TowerType, level: 0 | 1, angle = -0.6) => {
  ctx.save();
  ctx.lineWidth = 2;
  ctx.lineJoin = 'round';
  ctx.strokeStyle = INK;
  ctx.fillStyle = level ? YELLOW : '#ffffff';
  ctx.beginPath();
  ctx.arc(0, 0, 23, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  switch (type) {
    case 'cartographe':
      ctx.fillStyle = '#dbe6cf';
      for (let i = 0; i < 3; i++) {
        const x = -13.5 + i * 9;
        const skew = i % 2 ? 3 : -3;
        trace(ctx, [{ x, y: -9 - skew }, { x: x + 9, y: -9 + skew }, { x: x + 9, y: 9 + skew }, { x, y: 9 - skew }], true);
        ctx.fill();
        ctx.stroke();
      }
      ctx.strokeStyle = RED;
      trace(ctx, [{ x: -4, y: -4 }, { x: 4, y: 4 }]);
      ctx.stroke();
      trace(ctx, [{ x: 4, y: -4 }, { x: -4, y: 4 }]);
      ctx.stroke();
      break;
    case 'compteur':
      ctx.fillStyle = '#d5d9db';
      ctx.fillRect(-11, -14, 22, 28);
      ctx.strokeRect(-11, -14, 22, 28);
      ctx.fillStyle = INK;
      ctx.fillRect(-8, -10, 16, 9);
      ctx.fillStyle = '#ffffff';
      label(ctx, '000', 0, -3, 8);
      ctx.fillStyle = YELLOW;
      trace(ctx, [{ x: 2, y: 1 }, { x: -5, y: 8 }, { x: 0, y: 8 }, { x: -2, y: 13 }, { x: 5, y: 6 }, { x: 0, y: 6 }], true);
      ctx.lineWidth = 1;
      ctx.fill();
      ctx.stroke();
      break;
    case 'archeologue':
      ctx.rotate(0.6);
      ctx.fillStyle = '#9a6b3f';
      ctx.fillRect(-2, -17, 4, 19);
      ctx.strokeRect(-2, -17, 4, 19);
      ctx.fillRect(-6, -19, 12, 4);
      ctx.strokeRect(-6, -19, 12, 4);
      ctx.fillStyle = '#c9ced1';
      ctx.beginPath();
      ctx.moveTo(-7, 2);
      ctx.lineTo(7, 2);
      ctx.lineTo(7, 10);
      ctx.quadraticCurveTo(5, 17, 0, 19);
      ctx.quadraticCurveTo(-5, 17, -7, 10);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      break;
    case 'satellite':
      trace(ctx, [{ x: 0, y: 2 }, { x: -7, y: 15 }, { x: 7, y: 15 }], true);
      ctx.fillStyle = '#8c959a';
      ctx.fill();
      ctx.stroke();
      ctx.rotate(angle);
      ctx.fillStyle = '#e4e8ea';
      ctx.beginPath();
      ctx.moveTo(4, -14);
      ctx.quadraticCurveTo(-14, 0, 4, 14);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      trace(ctx, [{ x: 2, y: 0 }, { x: 14, y: 0 }]);
      ctx.stroke();
      ctx.fillStyle = RED;
      ctx.beginPath();
      ctx.arc(14, 0, 3, 0, Math.PI * 2);
      ctx.fill();
      break;
  }
  ctx.restore();
};

const drawEffect = (ctx: Ctx, effect: Effect) => {
  const progress = effect.age / effect.life;
  ctx.save();
  ctx.globalAlpha = 1 - progress;
  switch (effect.kind) {
    case 'stamp':
      ctx.translate(effect.x, effect.y - 14);
      ctx.rotate(-0.2);
      ctx.globalAlpha = Math.min(1, 2 - 2 * progress);
      ctx.strokeStyle = RED;
      ctx.fillStyle = RED;
      ctx.lineWidth = 2;
      ctx.strokeRect(-20, -9, 40, 17);
      label(ctx, 'FAUX', 0, 5, 13);
      break;
    case 'blast':
      ctx.fillStyle = 'rgba(154, 107, 63, 0.45)';
      ctx.beginPath();
      ctx.arc(effect.x, effect.y, effect.radius * (0.5 + progress / 2), 0, Math.PI * 2);
      ctx.fill();
      break;
    case 'beam':
      ctx.strokeStyle = RED;
      ctx.lineWidth = 3;
      trace(ctx, [effect, effect.to]);
      ctx.stroke();
      ctx.strokeRect(effect.to.x - 16, effect.to.y - 16, 32, 32);
      break;
    case 'hypnosis':
      ctx.strokeStyle = '#7a3f9c';
      ctx.lineWidth = 3;
      ctx.setLineDash([4, 6]);
      trace(ctx, [effect, effect.to]);
      ctx.stroke();
      break;
  }
  ctx.restore();
};

export type View = {
  selected: number | null;
  /** Tower type being considered for the selected slot. */
  preview: TowerType | null;
};

export const render = (ctx: Ctx, game: Game, view: View) => {
  drawMap(ctx, game.existence);

  SLOTS.forEach(({ x, y }, i) => {
    if (game.towers[i]) return;
    ctx.fillStyle = 'rgba(255, 255, 255, 0.55)';
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2;
    ctx.setLineDash([5, 5]);
    ctx.beginPath();
    ctx.arc(x, y, 21, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.setLineDash([]);
    trace(ctx, [{ x: x - 6, y }, { x: x + 6, y }]);
    ctx.stroke();
    trace(ctx, [{ x, y: y - 6 }, { x, y: y + 6 }]);
    ctx.stroke();
  });

  if (view.selected !== null) {
    const { x, y } = SLOTS[view.selected];
    const tower = game.towers[view.selected];
    const type = tower?.type ?? view.preview;
    if (type) {
      ctx.fillStyle = 'rgba(194, 38, 38, 0.1)';
      ctx.strokeStyle = 'rgba(194, 38, 38, 0.7)';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(x, y, TOWERS[type].levels[tower?.level ?? 0].range, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }
    ctx.strokeStyle = RED;
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(x, y, 28, 0, Math.PI * 2);
    ctx.stroke();
  }

  for (const enemy of game.enemies) drawEnemy(ctx, enemy);

  game.towers.forEach((tower, i) => {
    if (!tower) return;
    const { x, y } = SLOTS[i];
    ctx.save();
    ctx.translate(x, y);
    if (tower.asleep > 0) ctx.globalAlpha = 0.45;
    drawTower(ctx, tower.type, tower.level, tower.angle);
    ctx.restore();
    if (tower.asleep > 0) {
      ctx.fillStyle = '#7a3f9c';
      label(ctx, '???', x, y - 28, 18);
    }
  });

  for (const shot of game.shots) {
    ctx.fillStyle = shot.kind === 'cartographe' ? RED : '#9a6b3f';
    ctx.beginPath();
    ctx.arc(shot.x, shot.y, shot.kind === 'cartographe' ? 4 : 7, 0, Math.PI * 2);
    ctx.fill();
  }
  for (const effect of game.effects) drawEffect(ctx, effect);
};
