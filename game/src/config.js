// LUMENBARK — Penjaga Cahaya Terakhir. Every tuning number, colour and
// palette constant. Logical field 1024x576; the renderer scales it to the
// window. One full day/night cycle is 105 s (60 s day, 45 s night) so the
// day and night screenshots are quick to take.

export const FIELD = { width: 1024, height: 576 };
export const STEP = 1 / 60;

export const DAY_LEN = 60;
export const NIGHT_LEN = 45;
export const CYCLE_LEN = DAY_LEN + NIGHT_LEN;
export const WIN_NIGHT = 3; // survive the dawn of night 3 to win

/** Serif stack only — no webfonts, ever. */
export const FONT = 'Georgia, "Palatino Linotype", Palatino, "Times New Roman", serif';
/** Smallest text anywhere on canvas (never below 15.5 px). */
export const MIN_TEXT = 16;

export const PALETTE = {
  // Day
  skyDay: '#F2C879',
  skyDayTop: '#F7DE9E',
  groundDay: '#A67C52',
  groundDayDark: '#8F6A44',
  grassDay: '#7A9B6D',
  grassDayDark: '#5F7F55',
  // Night
  skyNight: '#1B2A4A',
  skyNightTop: '#0E1830',
  groundNight: '#4A3A5E',
  groundNightDark: '#3A2C4C',
  fogNight: '#3D2C5A',
  // Light
  torchLight: '#FF9F1C',
  torchCore: '#FFD166',
  treeGlow: '#FFE9A8',
  // UI
  woodDark: '#3A2A1A',
  woodPanel: '#5C4326',
  panel: 'rgba(46, 32, 18, 0.92)',
  panelEdge: '#C9A227',
  cream: '#FFF6DC',
  ink: '#2C221E',
  healthGreen: '#4CAF50',
  healthRed: '#E63946',
  hungerYellow: '#FFC300',
  wispEye: '#FFFFFF',
  wispBody: '#2A2140',
};

export const TREE = { x: 512, y: 300, trunkW: 46, crownR: 120, lightMax: 100 };

export const CAMPFIRE = { x: 512, y: 408, lightR: 140 };

export const PLAYER = {
  x: 512, y: 470, radius: 16, speed: 175,
  healthMax: 100, hungerMax: 100,
  swingRange: 96, swingArc: 1.5, swingCooldown: 0.55,
};

export const COSTS = {
  torch: { wood: 3, resin: 2 },
  fence: { wood: 4 },
};

export const ITEMS = {
  wood: { name: 'Kayu', short: 'Kayu', color: '#8B5A2B', icon: '🪵' },
  resin: { name: 'Resin', short: 'Resin', color: '#FFD166', icon: '✦' },
  mushroom: { name: 'Jamur', short: 'Jamur', color: '#E76F51', icon: '🍄' },
  torch: { name: 'Obor', short: 'Obor', color: '#FF9F1C', icon: '🔥' },
  roast: { name: 'Jamur Panggang', short: 'Panggang', color: '#C1662F', icon: '🍢' },
};
export const ITEM_ORDER = ['wood', 'resin', 'mushroom', 'torch', 'roast'];

export const WISP = {
  radius: 15, touchDamage: 8, treeDamage: 6,
  baseSpeed: 26, lateSpeed: 52, repelledSpeed: 14,
};

/** Demo values the title screen shows (seeded demo data). */
export const TITLE_BEST = 2; // best: survived to night 2
