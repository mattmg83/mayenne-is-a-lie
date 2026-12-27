import type { LaneId } from './map';

export type TowerType = 'cartographe' | 'compteur' | 'archeologue' | 'satellite';
export type EnemyType = 'habitant' | 'photo' | 'invite' | 'tgv' | 'agent' | 'festival';

export type TowerStats = {
  range: number;
  damage: number;
  /** Seconds between shots; 0 for towers that act continuously. */
  cooldown: number;
  splash: number;
  /** Speed multiplier applied to enemies in range; 1 means no slowdown. */
  slow: number;
};

export type TowerSpec = {
  name: string;
  effect: string;
  quote: string;
  slug: string;
  cost: number;
  upgradeName: string;
  upgradeCost: number;
  levels: [TowerStats, TowerStats];
};

export const TOWERS: Record<TowerType, TowerSpec> = {
  cartographe: {
    name: "Ex-cartographe de l'IGN",
    effect: 'Tir rapide, courte portée.',
    quote: "On lui a demandé d'ajouter une région. Il a demandé pourquoi.",
    slug: 'cartes-falsifiees',
    cost: 50,
    upgradeName: 'Compas assermenté',
    upgradeCost: 65,
    levels: [
      { range: 105, damage: 9, cooldown: 0.45, splash: 0, slow: 1 },
      { range: 120, damage: 18, cooldown: 0.4, splash: 0, slow: 1 },
    ],
  },
  compteur: {
    name: 'Compteur électrique',
    effect: 'Ralentit tout ce qui passe à portée.',
    quote: 'Consommation relevée : 0 kWh. Les abonnés sont formels.',
    slug: 'reseaux-electriques-sans-consommation',
    cost: 70,
    upgradeName: 'Relevé contradictoire',
    upgradeCost: 70,
    levels: [
      { range: 100, damage: 0, cooldown: 0, splash: 0, slow: 0.6 },
      { range: 120, damage: 0, cooldown: 0, splash: 0, slow: 0.42 },
    ],
  },
  archeologue: {
    name: 'Archéologue bredouille',
    effect: 'Dégâts de zone.',
    quote: "Trente ans de fouilles. Rien. Pas même un ticket de caisse.",
    slug: 'evidence-archeologique',
    cost: 90,
    upgradeName: 'Pelleteuse',
    upgradeCost: 110,
    levels: [
      { range: 115, damage: 30, cooldown: 1.2, splash: 52, slow: 1 },
      { range: 130, damage: 60, cooldown: 1.1, splash: 64, slow: 1 },
    ],
  },
  satellite: {
    name: 'Analyste satellite',
    effect: 'Très longue portée, gros dégâts, vise le plus résistant.',
    quote: '30 cm par pixel, et toujours aucun Lavallois.',
    slug: 'analyse-satellitaire',
    cost: 140,
    upgradeName: 'Images non censurées',
    upgradeCost: 160,
    levels: [
      { range: 220, damage: 70, cooldown: 2.7, splash: 0, slow: 1 },
      { range: 260, damage: 150, cooldown: 2.5, splash: 0, slow: 1 },
    ],
  },
};

export const TOWER_ORDER: TowerType[] = ['cartographe', 'compteur', 'archeologue', 'satellite'];

export type EnemySpec = {
  name: string;
  effect: string;
  slug: string;
  hp: number;
  speed: number;
  reward: number;
  /** Points of existence gained by Mayenne when this enemy gets through. */
  existence: number;
  radius: number;
};

export const ENEMIES: Record<EnemyType, EnemySpec> = {
  habitant: {
    name: 'Faux habitant',
    effect: "Se déplace en groupe. Jure qu'il vient de Laval.",
    slug: 'recensement-impossible',
    hp: 30, speed: 46, reward: 5, existence: 3, radius: 10,
  },
  photo: {
    name: 'Photo de mariage générée',
    effect: 'Une fois réfutée, libère trois invités.',
    slug: 'photos-de-mariage-generees',
    hp: 85, speed: 38, reward: 9, existence: 7, radius: 15,
  },
  invite: {
    name: 'Invité à six doigts',
    effect: 'Sort des photos de mariage.',
    slug: 'photos-de-mariage-generees',
    hp: 18, speed: 58, reward: 2, existence: 2, radius: 8,
  },
  tgv: {
    name: 'TGV Paris-Rennes',
    effect: 'Très rapide, arrive par la voie ferrée.',
    slug: 'le-tgv-paris-rennes',
    hp: 110, speed: 92, reward: 14, existence: 9, radius: 16,
  },
  agent: {
    name: 'Agent MK-Mayenne',
    effect: 'Fait oublier sa mission à une unité pendant 3 secondes.',
    slug: 'mk-mayenne',
    hp: 150, speed: 36, reward: 16, existence: 9, radius: 12,
  },
  festival: {
    name: 'Festival de Laval',
    effect: 'Boss. Produit de faux spectateurs en continu.',
    slug: 'le-festival-de-laval',
    hp: 1500, speed: 21, reward: 120, existence: 60, radius: 28,
  },
};

export type SpawnGroup = { type: EnemyType; count: number; gap: number; lane: LaneId; delay?: number };
export type Wave = { title: string; groups: SpawnGroup[] };

export const WAVES: Wave[] = [
  {
    title: 'Des gens affirment être nés à Laval.',
    groups: [{ type: 'habitant', count: 7, gap: 1.3, lane: 'paris' }],
  },
  {
    title: 'Le recensement annonce une population stable à la décimale près.',
    groups: [{ type: 'habitant', count: 12, gap: 0.9, lane: 'paris' }],
  },
  {
    title: 'Une délégation arrive par la Bretagne.',
    groups: [
      { type: 'habitant', count: 7, gap: 1.1, lane: 'bretagne' },
      { type: 'habitant', count: 7, gap: 1.1, lane: 'paris', delay: 5 },
    ],
  },
  {
    title: 'Un album de mariage est versé au dossier.',
    groups: [
      { type: 'photo', count: 4, gap: 2.6, lane: 'paris' },
      { type: 'habitant', count: 9, gap: 0.8, lane: 'bretagne', delay: 3 },
    ],
  },
  {
    title: 'La SNCF maintient que ses trains traversent la zone.',
    groups: [
      { type: 'tgv', count: 3, gap: 4, lane: 'rail', delay: 4 },
      { type: 'habitant', count: 12, gap: 0.8, lane: 'paris' },
    ],
  },
  {
    title: 'Le ministère envoie ses hypnotiseurs.',
    groups: [
      { type: 'agent', count: 2, gap: 5, lane: 'paris' },
      { type: 'agent', count: 1, gap: 5, lane: 'bretagne', delay: 3 },
      { type: 'habitant', count: 12, gap: 0.8, lane: 'bretagne' },
    ],
  },
  {
    title: 'La saison des mariages commence.',
    groups: [
      { type: 'photo', count: 6, gap: 1.8, lane: 'paris' },
      { type: 'photo', count: 4, gap: 2.2, lane: 'bretagne' },
      { type: 'tgv', count: 2, gap: 5, lane: 'rail', delay: 10 },
    ],
  },
  {
    title: 'Grands départs : la SNCF ajoute des rames.',
    groups: [
      { type: 'tgv', count: 6, gap: 3, lane: 'rail' },
      { type: 'habitant', count: 18, gap: 0.55, lane: 'bretagne' },
      { type: 'agent', count: 3, gap: 4, lane: 'paris', delay: 2 },
    ],
  },
  {
    title: "Toutes les administrations confirment. C'est louche.",
    groups: [
      { type: 'photo', count: 7, gap: 1.7, lane: 'bretagne' },
      { type: 'agent', count: 4, gap: 3, lane: 'paris' },
      { type: 'habitant', count: 20, gap: 0.5, lane: 'paris', delay: 4 },
      { type: 'tgv', count: 3, gap: 4, lane: 'rail', delay: 12 },
    ],
  },
  {
    title: 'Le Festival de Laval annonce sa programmation.',
    groups: [
      { type: 'festival', count: 1, gap: 1, lane: 'paris', delay: 2 },
      { type: 'habitant', count: 20, gap: 0.7, lane: 'bretagne' },
      { type: 'photo', count: 5, gap: 3, lane: 'bretagne', delay: 8 },
      { type: 'tgv', count: 4, gap: 6, lane: 'rail', delay: 14 },
    ],
  },
];

// Each threshold also reveals a feature on the map (see render.ts).
export const MILESTONES: { at: number; text: string }[] = [
  { at: 1, text: "Un panneau « Bienvenue en Mayenne » est signalé." },
  { at: 20, text: "L'A81 vient d'apparaître sur les cartes." },
  { at: 40, text: 'Laval existe désormais. Un rond-point est inauguré.' },
  { at: 60, text: 'La ville de Mayenne est confirmée par deux sources.' },
  { at: 80, text: 'Château-Gontier ouvre un office de tourisme.' },
];
