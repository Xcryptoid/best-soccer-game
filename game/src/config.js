// Every tuning number, colour and piece of geometry in one place. The playfield is a
// fixed 1280x720 logical area; the renderer scales it to the window, so no rule below
// depends on the screen size. A match lasts 120 real seconds, shown as 90 match minutes.

export const FIELD = { width: 1280, height: 720 };

/** The pitch rect, inside the stands. */
export const PITCH = { x: 100, y: 110, width: 1080, height: 500 };
export const PITCH_CX = PITCH.x + PITCH.width / 2;
export const PITCH_CY = PITCH.y + PITCH.height / 2;

/** Goal mouth: half-height of the opening, and how deep the net sits outside the pitch. */
export const GOAL = { half: 72, depth: 26 };

/** The simulation's fixed step, in seconds: 60 updates a second whatever the display's rate. */
export const STEP = 1 / 60;

/** A match is 120 real seconds, shown on the clock as 90 match minutes. */
export const MATCH = { seconds: 120, minutes: 90 };

/** How long the goal celebration holds before the conceding team kicks off again. */
export const GOAL_PAUSE = 2.5;

export const PLAYER = {
  radius: 13,
  /** Base running speed, pixels per second. */
  speed: 235,
  /** Sprint multiplies speed while stamina lasts. */
  sprintMultiplier: 1.35,
  /** Below this stamina a player runs tired. */
  tiredBelow: 20,
  tiredMultiplier: 0.82,
  /** Stamina points drained per sprinting second, and regained per resting second. */
  staminaDrain: 28,
  staminaRegen: 14,
  /** Seconds between tackle attempts. */
  tackleCooldown: 0.8,
  /** How close a tackle must be to reach the ball carrier. */
  tackleRange: 28,
  /** Chance a tackle in range wins the ball outright. */
  tackleChance: 0.65,
  /** How close a player must be to trap a slow ball. */
  trapRange: 22,
  /** A ball slower than this can be trapped. */
  trapSpeed: 90,
};

export const BALL = {
  radius: 7,
  /** Rolling friction: velocity kept per second. */
  friction: 0.55,
  /** A shot's speed, and how high it rises (purely visual: the shadow stays on the grass). */
  shotSpeed: 780,
  shotRise: 240,
  /** A pass's speed. */
  passSpeed: 400,
  /** Gravity on the ball's visual height, pixels per second squared. */
  gravity: 1400,
};

export const TEAM = [
  { name: 'Azure', full: 'Azure Athletic', short: 'AZU', colour: '#38b6ff', dark: '#0b5e8a', trim: '#ffffff' },
  { name: 'Crimson', full: 'Crimson Rovers', short: 'CRI', colour: '#ff5a5a', dark: '#8a1d1d', trim: '#ffffff' },
];

/** Formation anchors, as fractions of the pitch, for the home team (defends the left goal). */
export const FORMATION = [
  { role: 'gk', x: 0.03, y: 0.5 },
  { role: 'df', x: 0.26, y: 0.24 },
  { role: 'df', x: 0.26, y: 0.76 },
  { role: 'fw', x: 0.48, y: 0.3 },
  { role: 'fw', x: 0.48, y: 0.7 },
];

export const PALETTE = {
  backdrop: '#0d1526',
  stand: '#141d33',
  standEdge: '#1d2947',
  stripeA: '#2f9e44',
  stripeB: '#2a8f3c',
  line: '#eef5ee',
  goalNet: '#dfe8df',
  scoreboard: '#101828',
  scoreboardEdge: '#26314d',
  text: '#eef1f5',
  muted: '#9aa5b8',
  gold: '#f2c94c',
  banner: '#ffd94d',
};

export const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';

/** Where the best result (biggest winning margin) is kept between visits (this browser only). */
export const BEST_KEY = 'sunday-league-showdown.best';
