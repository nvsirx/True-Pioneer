// lib/levels.ts — reputation levels (PRD §3, feature 7)

export interface Level {
  name: string;
  minXp: number;
}

export const LEVELS: Level[] = [
  { name: "Novice", minXp: 0 },
  { name: "Trusted", minXp: 50 },
  { name: "Expert", minXp: 150 },
  { name: "Elite", minXp: 300 },
];

export function getLevel(xp: number): Level {
  let current = LEVELS[0];
  for (const level of LEVELS) {
    if (xp >= level.minXp) current = level;
  }
  return current;
}

export function getNextLevel(xp: number): Level | null {
  for (const level of LEVELS) {
    if (xp < level.minXp) return level;
  }
  return null;
}

/** 0..1 progress from the current level toward the next (1 at max level). */
export function getLevelProgress(xp: number): number {
  const current = getLevel(xp);
  const next = getNextLevel(xp);
  if (!next) return 1;
  return (xp - current.minXp) / (next.minXp - current.minXp);
}
