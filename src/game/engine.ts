import { ENEMIES, MILESTONES, TOWERS, WAVES, type EnemyType, type TowerType } from './content';
import { LANES, SLOTS, pointAt, type LaneId, type Point } from './map';

/** The simulation only advances in steps of this size, so results do not depend on frame rate. */
export const STEP = 1 / 60;

const START_MONEY = 190;
const HP_GROWTH_PER_WAVE = 0.12;
const SELL_RATIO = 0.6;
const HYPNOSIS_RANGE = 120;
const HYPNOSIS_PERIOD = 6;
const HYPNOSIS_DURATION = 3;
const FESTIVAL_SPAWN_PERIOD = 2.5;

export type Enemy = {
  id: number;
  type: EnemyType;
  lane: LaneId;
  distance: number;
  x: number;
  y: number;
  angle: number;
  hp: number;
  maxHp: number;
  slowed: boolean;
  /** Countdown to the special ability of agents and of the festival. */
  ability: number;
  dead: boolean;
};

export type Tower = {
  type: TowerType;
  level: 0 | 1;
  slot: number;
  cooldown: number;
  asleep: number;
  spent: number;
  angle: number;
};

export type Shot = {
  kind: 'cartographe' | 'archeologue';
  x: number;
  y: number;
  target: Enemy;
  damage: number;
  splash: number;
};

export type Effect =
  | { kind: 'stamp'; x: number; y: number; age: number; life: number }
  | { kind: 'blast'; x: number; y: number; radius: number; age: number; life: number }
  | { kind: 'beam'; x: number; y: number; to: Point; age: number; life: number }
  | { kind: 'hypnosis'; x: number; y: number; to: Point; age: number; life: number };

export type Phase = 'preparation' | 'wave' | 'won' | 'lost';

type PendingSpawn = { at: number; type: EnemyType; lane: LaneId };

export type Game = {
  phase: Phase;
  /** Number of waves started so far. */
  wave: number;
  money: number;
  existence: number;
  debunked: number;
  time: number;
  waveTime: number;
  pending: PendingSpawn[];
  enemies: Enemy[];
  towers: (Tower | null)[];
  shots: Shot[];
  effects: Effect[];
  /** Newest first. */
  log: string[];
  nextId: number;
};

export const createGame = (): Game => ({
  phase: 'preparation',
  wave: 0,
  money: START_MONEY,
  existence: 0,
  debunked: 0,
  time: 0,
  waveTime: 0,
  pending: [],
  enemies: [],
  towers: SLOTS.map(() => null),
  shots: [],
  effects: [],
  log: [],
  nextId: 1,
});

const say = (game: Game, text: string) => {
  game.log = [text, ...game.log].slice(0, 4);
};

const isOver = (game: Game) => game.phase === 'won' || game.phase === 'lost';

export const sellValue = (tower: Tower) => Math.floor(tower.spent * SELL_RATIO);

export const build = (game: Game, slot: number, type: TowerType): boolean => {
  const { cost } = TOWERS[type];
  if (isOver(game) || game.towers[slot] || game.money < cost) return false;
  game.money -= cost;
  game.towers[slot] = { type, level: 0, slot, cooldown: 0, asleep: 0, spent: cost, angle: -Math.PI / 2 };
  return true;
};

export const upgrade = (game: Game, slot: number): boolean => {
  const tower = game.towers[slot];
  if (isOver(game) || !tower || tower.level === 1) return false;
  const { upgradeCost } = TOWERS[tower.type];
  if (game.money < upgradeCost) return false;
  game.money -= upgradeCost;
  tower.spent += upgradeCost;
  tower.level = 1;
  return true;
};

export const sell = (game: Game, slot: number): boolean => {
  const tower = game.towers[slot];
  if (isOver(game) || !tower) return false;
  game.money += sellValue(tower);
  game.towers[slot] = null;
  return true;
};

export const startWave = (game: Game): boolean => {
  if (game.phase !== 'preparation') return false;
  const wave = WAVES[game.wave];
  game.wave += 1;
  game.waveTime = 0;
  game.phase = 'wave';
  game.pending = wave.groups
    .flatMap(({ type, count, gap, lane, delay = 0 }) =>
      Array.from({ length: count }, (_, i) => ({ at: delay + i * gap, type, lane })))
    .sort((a, b) => a.at - b.at);
  say(game, wave.title);
  return true;
};

export const score = (game: Game) =>
  game.debunked * 10 + (game.phase === 'won' ? (100 - Math.round(game.existence)) * 50 : 0);

const spawn = (game: Game, type: EnemyType, lane: LaneId, distance = 0) => {
  const hp = Math.round(ENEMIES[type].hp * (1 + HP_GROWTH_PER_WAVE * (game.wave - 1)));
  game.enemies.push({
    id: game.nextId++,
    type,
    lane,
    distance,
    ...pointAt(LANES[lane], distance),
    hp,
    maxHp: hp,
    slowed: false,
    ability: type === 'festival' ? FESTIVAL_SPAWN_PERIOD : HYPNOSIS_PERIOD / 2,
    dead: false,
  });
};

const hurt = (game: Game, enemy: Enemy, damage: number) => {
  if (enemy.dead) return;
  enemy.hp -= damage;
  if (enemy.hp > 0) return;
  enemy.dead = true;
  game.debunked += 1;
  game.money += ENEMIES[enemy.type].reward;
  game.effects.push({ kind: 'stamp', x: enemy.x, y: enemy.y, age: 0, life: 0.9 });
  if (enemy.type === 'photo') {
    for (const offset of [-14, 0, 14]) spawn(game, 'invite', enemy.lane, Math.max(0, enemy.distance + offset));
  }
  if (enemy.type === 'festival') say(game, 'Le Festival de Laval est annulé. Il l’a toujours été.');
};

const leak = (game: Game, enemy: Enemy) => {
  enemy.dead = true;
  const before = game.existence;
  game.existence = Math.min(100, before + ENEMIES[enemy.type].existence);
  for (const { at, text } of MILESTONES) {
    if (before < at && game.existence >= at) say(game, text);
  }
};

const within = (a: Point, b: Point, radius: number) => (a.x - b.x) ** 2 + (a.y - b.y) ** 2 <= radius ** 2;

const updateEnemies = (game: Game) => {
  for (const enemy of game.enemies) enemy.slowed = false;

  // Slows do not stack: only the strongest one applies.
  const speedFactor = new Map<Enemy, number>();
  for (const tower of game.towers) {
    if (!tower || tower.asleep > 0) continue;
    const { slow, range } = TOWERS[tower.type].levels[tower.level];
    if (slow === 1) continue;
    for (const enemy of game.enemies) {
      if (!within(SLOTS[tower.slot], enemy, range)) continue;
      enemy.slowed = true;
      speedFactor.set(enemy, Math.min(slow, speedFactor.get(enemy) ?? 1));
    }
  }

  // Copied because the festival spawns enemies while iterating.
  for (const enemy of [...game.enemies]) {
    enemy.distance += ENEMIES[enemy.type].speed * (speedFactor.get(enemy) ?? 1) * STEP;
    const lane = LANES[enemy.lane];
    Object.assign(enemy, pointAt(lane, enemy.distance));
    if (enemy.distance >= lane.total) {
      leak(game, enemy);
      continue;
    }

    if (enemy.type === 'agent') {
      enemy.ability -= STEP;
      if (enemy.ability <= 0) {
        const victim = game.towers
          .filter((t): t is Tower => !!t && t.asleep <= 0 && within(SLOTS[t.slot], enemy, HYPNOSIS_RANGE))
          .sort((a, b) => b.spent - a.spent)[0];
        if (victim) {
          victim.asleep = HYPNOSIS_DURATION;
          enemy.ability = HYPNOSIS_PERIOD;
          game.effects.push({ kind: 'hypnosis', x: enemy.x, y: enemy.y, to: SLOTS[victim.slot], age: 0, life: 0.6 });
        }
      }
    } else if (enemy.type === 'festival') {
      enemy.ability -= STEP;
      if (enemy.ability <= 0) {
        enemy.ability = FESTIVAL_SPAWN_PERIOD;
        spawn(game, 'habitant', enemy.lane, enemy.distance + 20);
      }
    }
  }
};

const remaining = (enemy: Enemy) => LANES[enemy.lane].total - enemy.distance;

const updateTowers = (game: Game) => {
  for (const tower of game.towers) {
    if (!tower) continue;
    if (tower.asleep > 0) {
      tower.asleep -= STEP;
      continue;
    }
    const stats = TOWERS[tower.type].levels[tower.level];
    if (stats.damage === 0) continue;
    tower.cooldown -= STEP;
    if (tower.cooldown > 0) continue;

    const origin = SLOTS[tower.slot];
    let target: Enemy | null = null;
    for (const enemy of game.enemies) {
      if (enemy.dead || !within(origin, enemy, stats.range)) continue;
      if (!target) target = enemy;
      else if (tower.type === 'satellite' && enemy.hp !== target.hp) {
        if (enemy.hp > target.hp) target = enemy;
      } else if (remaining(enemy) < remaining(target)) target = enemy;
    }
    if (!target) continue;

    tower.cooldown = stats.cooldown;
    tower.angle = Math.atan2(target.y - origin.y, target.x - origin.x);
    if (tower.type === 'satellite') {
      game.effects.push({ kind: 'beam', ...origin, to: { x: target.x, y: target.y }, age: 0, life: 0.25 });
      hurt(game, target, stats.damage);
    } else if (tower.type !== 'compteur') {
      game.shots.push({ kind: tower.type, ...origin, target, damage: stats.damage, splash: stats.splash });
    }
  }
};

const updateShots = (game: Game) => {
  game.shots = game.shots.filter((shot) => {
    const speed = (shot.kind === 'cartographe' ? 420 : 260) * STEP;
    const dx = shot.target.x - shot.x;
    const dy = shot.target.y - shot.y;
    const distance = Math.hypot(dx, dy);
    if (distance > speed) {
      shot.x += (dx / distance) * speed;
      shot.y += (dy / distance) * speed;
      return true;
    }
    if (shot.splash > 0) {
      const { x, y } = shot.target;
      game.effects.push({ kind: 'blast', x, y, radius: shot.splash, age: 0, life: 0.35 });
      // Copied so that guests released by a photo are not hit by the same blast.
      for (const enemy of [...game.enemies]) {
        if (within(shot.target, enemy, shot.splash)) hurt(game, enemy, shot.damage);
      }
    } else {
      hurt(game, shot.target, shot.damage);
    }
    return false;
  });
};

/** Advances the simulation by one STEP. */
export const step = (game: Game) => {
  if (isOver(game)) return;
  game.time += STEP;
  for (const effect of game.effects) effect.age += STEP;
  game.effects = game.effects.filter((effect) => effect.age < effect.life);

  if (game.phase === 'wave') {
    game.waveTime += STEP;
    while (game.pending.length > 0 && game.pending[0].at <= game.waveTime) {
      const { type, lane } = game.pending.shift()!;
      spawn(game, type, lane);
    }
  }

  updateEnemies(game);
  updateTowers(game);
  updateShots(game);
  game.enemies = game.enemies.filter((enemy) => !enemy.dead);

  if (game.existence >= 100) {
    game.phase = 'lost';
  } else if (game.phase === 'wave' && game.pending.length === 0 && game.enemies.length === 0) {
    if (game.wave === WAVES.length) {
      game.phase = 'won';
    } else {
      const bonus = 25 + 5 * game.wave;
      game.money += bonus;
      game.phase = 'preparation';
      say(game, `Vague repoussée. Un informateur verse ${bonus} tuyaux.`);
    }
  }
};
