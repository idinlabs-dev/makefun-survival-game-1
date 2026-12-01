// LUMENBARK — Penjaga Cahaya Terakhir.
// Every number that tunes the game lives here, in one place, so a balance
// change never means hunting through the update code.

export const VIEW = { width: 960, height: 540 };

// A full day is 60 s of gathering light, a full night 45 s of wisps.
// Three nights and the forest is safe again.
export const DAY_LENGTH = 60;
export const NIGHT_LENGTH = 45;
export const NIGHTS_TO_WIN = 3;

// The player, Rook, keeper of the last glowing tree.
export const PLAYER = {
  radius: 14,
  speed: 155,
  startX: 480,
  startY: 410,
  swingReach: 88,
  swingCooldown: 0.7,
  hurtCooldown: 1.0,
};

// The Lumenbark itself: the thing the whole game protects.
export const TREE = { x: 480, y: 250, trunkRadius: 34, glowRadius: 120 };
export const CAMPFIRE = { x: 480, y: 340, lightRadius: 115 };

// Vital numbers. Hunger drains on its own; at zero it starts eating health.
export const VITALS = {
  healthMax: 100,
  hungerMax: 100,
  lightMax: 100,
  hungerDrainDay: 0.55,
  hungerDrainNight: 0.8,
  starveHealthDrain: 2.5,
  wispTouchDamage: 12,
  wispTreeDamage: 6,
  mushroomFood: 15,
  roastFood: 40,
};

// What a node gives, and how many hits it takes before it is gone.
export const NODES = {
  log: { hits: 3, yield: 1, label: 'Kayu', count: 10 },
  resin: { hits: 2, yield: 1, label: 'Resin', count: 6 },
  mushroom: { hits: 1, yield: 1, label: 'Jamur', count: 8 },
};

// Crafting recipes. An obor is a circle of safe light; a pagar is a wall
// the wisps chew on instead of the tree.
export const RECIPES = {
  torch: { wood: 3, resin: 2, lightRadius: 130, burnSeconds: 40 },
  fence: { wood: 4, hp: 30 },
};

// Shadewisps: how many come, how fast, how they grow each night.
export const WISPS = {
  basePerNight: 3,
  extraPerNight: 2,
  speedMin: 34,
  speedMax: 56,
  nightSpeedBonus: 6,
  spawnInterval: 3.2,
  spawnIntervalMin: 1.4,
  touchRadius: 26,
  treeTouchRadius: 46,
};

// Warm day, cold night. The palette is the mood of the whole game.
export const COLORS = {
  daySky: '#F2C879',
  dayGround: '#A67C52',
  dayGroundDark: '#96683F',
  dayLeaf: '#7A9B6D',
  dayLeafDark: '#5F7F55',
  nightSky: '#1B2A4A',
  nightGround: '#232B3D',
  nightFog: '#3D2C5A',
  torchFlame: '#FF9F1C',
  torchGlow: '#FFC95E',
  wispBody: '#241F33',
  wispEye: '#FFFFFF',
  treeGlow: '#FFE9A8',
  treeBark: '#6B4A2F',
  treeLeaf: '#8FBF7A',
  cloak: '#4A7C59',
  cloakDark: '#35593F',
  hudPanel: 'rgba(43, 28, 16, 0.88)',
  hudEdge: '#C9A227',
};

// Inventory slots, in the order the HUD shows them.
export const SLOTS = ['wood', 'resin', 'mushroom', 'roast', 'torch'];
export const SLOT_LABELS = {
  wood: 'Kayu',
  resin: 'Resin',
  mushroom: 'Jamur',
  roast: 'Panggang',
  torch: 'Obor',
};
