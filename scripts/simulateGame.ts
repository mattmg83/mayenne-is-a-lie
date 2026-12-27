// Plays "Opération Page Blanche" without a browser to check its balance.
// Usage: npx tsx scripts/simulateGame.ts [games per strategy]
import { TOWERS, TOWER_ORDER, WAVES, type TowerType } from '../src/game/content';
import { build, createGame, startWave, step, upgrade, type Game } from '../src/game/engine';
import { LANES, MAYENNE_OUTLINE, SLOTS, type LaneId } from '../src/game/map';

const distanceToLane = (slot: number, lane: LaneId) =>
  Math.min(...LANES[lane].points.map((p) => Math.hypot(p.x - SLOTS[slot].x, p.y - SLOTS[slot].y)));

const inMayenne = ({ x, y }: { x: number; y: number }) => {
  let inside = false;
  MAYENNE_OUTLINE.forEach((a, i) => {
    const b = MAYENNE_OUTLINE[(i + 1) % MAYENNE_OUTLINE.length];
    if (a.y > y !== b.y > y && x < ((b.x - a.x) * (y - a.y)) / (b.y - a.y) + a.x) inside = !inside;
  });
  return inside;
};

SLOTS.forEach((slot, i) => {
  const lanes = Object.keys(LANES) as LaneId[];
  const nearest = Math.min(...lanes.map((lane) => distanceToLane(i, lane)));
  const neighbour = Math.min(...SLOTS.filter((s) => s !== slot).map((s) => Math.hypot(s.x - slot.x, s.y - slot.y)));
  if (nearest < 36 || nearest > 85 || neighbour < 68 || inMayenne(slot)) {
    console.log(`Slot ${i} misplaced: lane ${nearest.toFixed(0)}, neighbour ${neighbour.toFixed(0)}, inside ${inMayenne(slot)}`);
  }
});

const pick = <T,>(items: T[]): T => items[Math.floor(Math.random() * items.length)];

// Slots ranked by how much lane a short-range tower would cover there.
const coverage = SLOTS.map((slot) =>
  Object.values(LANES).reduce((sum, lane) =>
    sum + lane.points.filter((p) => Math.hypot(p.x - slot.x, p.y - slot.y) < 105).length, 0));

type Strategy = (game: Game) => void;

const spend = (types: TowerType[], informed: boolean): Strategy => (game) => {
  for (let tries = 0; tries < 60; tries++) {
    const upgradable = SLOTS.map((_, i) => i).filter((i) => game.towers[i]?.level === 0);
    if (upgradable.length > 0 && Math.random() < 0.4) {
      upgrade(game, pick(upgradable));
      continue;
    }
    // The Brittany lane only opens at wave 3, so an informed player waits for it.
    const free = SLOTS.map((_, i) => i).filter((i) => !game.towers[i] && (!informed || game.wave >= 2 || i < 12));
    if (free.length === 0) continue;
    const slot = informed ? [pick(free), pick(free), pick(free)].sort((a, b) => coverage[b] - coverage[a])[0] : pick(free);
    build(game, slot, pick(types));
  }
};

const strategies: Record<string, Strategy> = {
  'passive': () => {},
  'random slots, all towers': spend(TOWER_ORDER, false),
  'good slots, all towers': spend(TOWER_ORDER, true),
  'good slots, few meters': spend(['cartographe', 'cartographe', 'archeologue', 'archeologue', 'satellite', 'satellite', 'compteur'], true),
  ...Object.fromEntries(TOWER_ORDER.map((type) => [`good slots, only ${type}`, spend([type], true)])),
};

const games = Number(process.argv[2] ?? 40);
for (const [name, strategy] of Object.entries(strategies)) {
  let wins = 0;
  let seconds = 0;
  const reached: number[] = [];
  const existence: number[] = [];
  for (let n = 0; n < games; n++) {
    const game = createGame();
    let steps = 0;
    while (game.phase !== 'won' && game.phase !== 'lost') {
      if (game.phase === 'preparation') {
        strategy(game);
        startWave(game);
      }
      if (steps % 60 === 0) strategy(game);
      step(game);
      if (++steps > 60 * 3600) throw new Error(`Wave ${game.wave} never ends`);
    }
    seconds += game.time;
    reached.push(game.wave);
    if (game.phase === 'won') {
      wins++;
      existence.push(game.existence);
    }
  }
  const mean = (xs: number[]) => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : NaN).toFixed(1);
  console.log(`${name.padEnd(30)} wins ${wins}/${games}  mean wave ${mean(reached)}/${WAVES.length}  existence on win ${mean(existence)}  ${(seconds / games / 60).toFixed(1)} min`);
}
console.log('Costs:', TOWER_ORDER.map((t) => `${t} ${TOWERS[t].cost}+${TOWERS[t].upgradeCost}`).join(', '));
