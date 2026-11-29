// WRECKSMITH — materials.js
// What each building material is: how strong it is, what it costs, how it
// looks, and how it breaks. The physics engine only sees breakStrain and
// stiffness; this file is where a material gets its character.

export const MATERIALS = {
  wood: {
    label: 'Wood beam',
    cost: 1,
    color: '#b07a3e',
    dark: '#7d5527',
    light: '#d9a55e',
    breakStrain: 0.085,
    stiffness: 1,
    width: 7,
    snapSound: 'crack',
  },
  steel: {
    label: 'Steel beam',
    cost: 3,
    color: '#7f8ea3',
    dark: '#55627a',
    light: '#aeb9cc',
    breakStrain: 0.05,
    stiffness: 1,
    width: 5,
    snapSound: 'clang',
  },
  rope: {
    label: 'Rope',
    cost: 1,
    color: '#c9b18a',
    dark: '#a68d63',
    light: '#e8d9b8',
    breakStrain: 0.16,
    stiffness: 0.9,
    width: 2,
    ropeOnly: true,
    snapSound: 'snap',
  },
  stone: {
    label: 'Stone block',
    cost: 2,
    color: '#8d8d94',
    dark: '#62626b',
    light: '#b5b5bd',
    breakStrain: 0.04,
    stiffness: 1,
    width: 9,
    snapSound: 'crumble',
  },
};

export const SPAWN_KINDS = {
  ball: {
    label: 'Ball',
    cost: 1,
    radius: 14,
    color: '#e8b23a',
    bouncy: 0.5,
  },
  heavyBall: {
    label: 'Wrecking ball',
    cost: 4,
    radius: 26,
    color: '#3c3f47',
    bouncy: 0.2,
    heavy: true,
  },
  box: {
    label: 'Crate',
    cost: 2,
    size: 34,
    color: '#c98f4a',
    bouncy: 0.2,
  },
  wheel: {
    label: 'Wheel',
    cost: 3,
    radius: 18,
    color: '#2f333d',
    bouncy: 0.4,
  },
  bomb: {
    label: 'Bomb',
    cost: 3,
    radius: 12,
    color: '#22242a',
    bouncy: 0.1,
  },
  orb: {
    label: 'Golden orb',
    cost: 0,
    radius: 16,
    color: '#ffd94a',
    bouncy: 0.55,
  },
};

// How strained a beam looks: green calm, amber loaded, red about to snap.
export function stressColor(stress, breakStrain) {
  const ratio = Math.min(1, stress / breakStrain);
  if (ratio < 0.45) return null;
  if (ratio < 0.75) return 'rgba(255, 176, 32, 0.85)';
  return 'rgba(255, 64, 32, 0.95)';
}
