// The world is a square so that it stays readable on a phone in portrait.
export const WORLD = 720;

export type Point = { x: number; y: number };

// Equirectangular projection centred on the department. Longitude is
// compressed by cos(48°).
export const project = (lon: number, lat: number): Point => ({
  x: 360 + (lon + 0.65) * 190,
  y: 360 - (lat - 48.15) * 286,
});

const ring = (coords: [number, number][]) => coords.map(([lon, lat]) => project(lon, lat));

export const MAYENNE_OUTLINE = ring([
  [-1.07, 48.51], [-0.86, 48.5], [-0.72, 48.45], [-0.55, 48.48], [-0.37, 48.49],
  [-0.2, 48.56], [-0.06, 48.4], [-0.1, 48.22], [-0.24, 48.13], [-0.27, 48.02],
  [-0.37, 47.93], [-0.42, 47.8], [-0.62, 47.74], [-0.9, 47.77], [-1.22, 47.78],
  [-1.18, 47.84], [-1.02, 47.88], [-1.04, 48.02], [-1.09, 48.12], [-1.06, 48.3],
]);

export const LAND_OUTLINE = ring([
  [-2.7, 48.55], [-2.3, 48.66], [-2.0, 48.67], [-1.85, 48.6], [-1.5, 48.63],
  [-1.58, 48.85], [-1.6, 49.2], [-1.8, 49.5], [-1.2, 49.5], [-1.12, 49.35],
  [-0.7, 49.34], [-0.2, 49.28], [0.1, 49.42], [0.2, 49.6], [1.5, 49.6],
  [1.5, 46.7], [-1.9, 46.7], [-2.05, 47.05], [-2.1, 47.27], [-2.7, 47.4],
]);

export const CITIES = [
  { name: 'Rennes', ...project(-1.68, 48.11) },
  { name: 'Caen', ...project(-0.37, 49.18) },
  { name: 'Alençon', ...project(0.09, 48.43) },
  { name: 'Le Mans', ...project(0.2, 48.0) },
  { name: 'Angers', ...project(-0.55, 47.47) },
  { name: 'Nantes', ...project(-1.55, 47.22) },
  { name: 'Tours', ...project(0.69, 47.39) },
];

export const LAVAL = project(-0.77, 48.07);
export const MAYENNE_TOWN = project(-0.615, 48.3);
export const CHATEAU_GONTIER = project(-0.7, 47.83);
export const EVRON = project(-0.4, 48.155);

export type LaneId = 'paris' | 'bretagne' | 'rail';

export type Lane = {
  id: LaneId;
  points: Point[];
  /** Cumulative length at each point. */
  lengths: number[];
  total: number;
};

const SEGMENT_STEPS = 14;

// Catmull-Rom through the control points, sampled into a polyline so that
// movement can be expressed as a distance along the lane.
const buildLane = (id: LaneId, control: [number, number][]): Lane => {
  const c = control.map(([x, y]) => ({ x, y }));
  const points: Point[] = [];
  for (let i = 0; i < c.length - 1; i++) {
    const p0 = c[Math.max(0, i - 1)];
    const p1 = c[i];
    const p2 = c[i + 1];
    const p3 = c[Math.min(c.length - 1, i + 2)];
    for (let s = 0; s < SEGMENT_STEPS; s++) {
      const t = s / SEGMENT_STEPS;
      const axis = (a: number, b: number, d: number, e: number) =>
        0.5 * (2 * b + (d - a) * t + (2 * a - 5 * b + 4 * d - e) * t * t + (3 * b - a - 3 * d + e) * t ** 3);
      points.push({ x: axis(p0.x, p1.x, p2.x, p3.x), y: axis(p0.y, p1.y, p2.y, p3.y) });
    }
  }
  points.push(c[c.length - 1]);

  const lengths = [0];
  for (let i = 1; i < points.length; i++) {
    lengths.push(lengths[i - 1] + Math.hypot(points[i].x - points[i - 1].x, points[i].y - points[i - 1].y));
  }
  return { id, points, lengths, total: lengths[lengths.length - 1] };
};

export const LANES: Record<LaneId, Lane> = {
  paris: buildLane('paris', [
    [745, 60], [570, 62], [420, 85], [410, 160], [530, 170], [640, 205],
    [645, 305], [545, 335], [521, 403], [575, 490], [490, 570], [379, 554], [350, 474],
  ]),
  bretagne: buildLane('bretagne', [
    [-25, 610], [110, 625], [190, 560], [130, 480], [55, 420], [70, 310],
    [164, 290], [215, 350], [277, 383],
  ]),
  rail: buildLane('rail', [[745, 420], [640, 425], [521, 403], [438, 372]]),
};

export const pointAt = (lane: Lane, distance: number): Point & { angle: number } => {
  const d = Math.max(0, Math.min(lane.total, distance));
  let lo = 0;
  let hi = lane.lengths.length - 1;
  while (hi - lo > 1) {
    const mid = (lo + hi) >> 1;
    if (lane.lengths[mid] <= d) lo = mid;
    else hi = mid;
  }
  const a = lane.points[lo];
  const b = lane.points[hi];
  const t = (d - lane.lengths[lo]) / (lane.lengths[hi] - lane.lengths[lo] || 1);
  return { x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t, angle: Math.atan2(b.y - a.y, b.x - a.x) };
};

// Fixed posts rather than free placement: on a 390px screen a free grid cell
// would be too small to tap reliably.
export const SLOTS: Point[] = [
  { x: 480, y: 118 },
  { x: 345, y: 125 },
  { x: 590, y: 125 },
  { x: 580, y: 255 },
  { x: 480, y: 225 },
  { x: 695, y: 255 },
  { x: 600, y: 375 },
  { x: 465, y: 440 },
  { x: 500, y: 510 },
  { x: 430, y: 620 },
  { x: 305, y: 520 },
  { x: 640, y: 490 },
  { x: 125, y: 365 },
  { x: 205, y: 430 },
  { x: 115, y: 555 },
  { x: 235, y: 625 },
  { x: 115, y: 240 },
  { x: 45, y: 520 },
];
