// config.js — ONE source of truth for Giblet's Great Escape (PLAN §5).
// Every number the game shows comes from a constant here (honesty rule H1).
export const CONFIG = {
  // Canvas (logical game size; the page scales the canvas, coordinates stay fixed).
  CANVAS_W: 1280,
  CANVAS_H: 720,

  // Rooms.
  ROOMS: 3,
  ROOM_NAMES: ['THE FARMYARD', 'THE BARN', 'THE KITCHEN'],

  // Exact counts — the title numbers. Never hard-code these anywhere else.
  TRAPS_PER_ROOM: [5, 6, 7], // 18 total
  HIDES_PER_ROOM: 3, // 9 total
  KEYS_TOTAL: 2,
  CORN_PER_ROOM: 4, // 12 total

  // Lives and time.
  LIVES: 3,
  PAR_SECONDS: 210, // 3:30

  // Player speeds (px/s).
  WALK_SPEED: 200,
  SNEAK_SPEED: 100,
  DASH_SPEED: 520,
  DASH_TIME: 0.18,
  DASH_COOLDOWN: 2.0,
  TURKEY_RADIUS: 16,

  // Farmer speeds (px/s).
  PATROL_SPEEDS: [150, 180, 210],
  CHASE_SPEED: 260,
  SEARCH_SPEED: 170,

  // Vision cone.
  CONE_RANGE: 260,
  CONE_HALF_ANGLE: Math.PI / 4, // 45 degrees each side = 90-degree cone
  SUSPICION_CENTRE: 0.5, // per second
  SUSPICION_EDGE: 0.25, // per second
  SNEAK_SUSPICION_MULT: 0.5,
  CHASE_LOSE_SIGHT_SECONDS: 3,

  // Noise rings (px radius).
  NOISE_WALK: 120,
  NOISE_DASH: 260,
  NOISE_CREAK: 260,

  // Traps.
  SNARE_RADIUS: 34,
  SLOW_RADIUS: 60,
  SLOW_MULT: 0.4,
  SWING_RADIUS: 110,
  OVEN_RADIUS: 90,
  OVEN_DRAIN_SECONDS: 1.5,
  KNIFE_RADIUS: 200,
  KNIFE_ARC: Math.PI / 2,
  TELEGRAPH_SECONDS: 0.5,
  LUNGE_RADIUS: 120,
  LUNGE_TELEGRAPH: 0.5,
  INVULN_SECONDS: 1.2,
  ROOT_SECONDS: 1.0,

  // Score values.
  CORN_SCORE: 10,
  FEATHER_SCORE: 50,
  NEAR_MISS_SCORE: 5,
  NARROW_ESCAPE_SCORE: 10,
  DOOR_SCORE: 100,
  TIME_BONUS_PER_SECOND: 5,

  // Interaction.
  PICKUP_RADIUS: 30,
  HIDE_STILL_SECONDS: 0.25,

  // Palette — one autumn palette, used by every draw call.
  PALETTE: {
    orange: '#C65D21',
    cranberry: '#8E2A3C',
    gold: '#F2B705',
    green: '#4A7C3A',
    cream: '#FFF3D6',
    wood: '#7A4A2B',
    dirt: '#B07A3E',
    barnWood: '#8A5A30',
    tileLight: '#F5E6C8',
    tileDark: '#D9A05B',
    conePatrol: 'rgba(242,183,5,0.25)',
    coneChase: 'rgba(217,43,43,0.30)',
    noiseRing: 'rgba(255,255,255,0.35)',
    ink: '#2B1A12',
  },
};

export const TITLE =
  "Giblet's Great Escape: Top-Down Turkey Stealth — 3 Rooms, 9 Hides, 18 Traps, Outwit Farmer Crumb";
