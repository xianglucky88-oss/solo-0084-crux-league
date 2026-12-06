import { walls } from './walls.js';

export const attemptsPerWall = 2;
export const competitors = Object.freeze(['青石', '赭石']);

export const attemptsPerRound = competitors.length * attemptsPerWall;

export function scheduleLength(wallSet = walls) {
  return wallSet.length * attemptsPerRound;
}

export function turn(index, wallSet = walls) {
  const total = wallSet.length * attemptsPerRound;
  if (!Number.isInteger(index) || index < 0 || index >= total) return null;
  const wallIndex = Math.floor(index / attemptsPerRound);
  return { wall: wallSet[wallIndex], wallIndex, athlete: (index + wallIndex) % competitors.length,
    number: Math.floor(index / competitors.length) % attemptsPerWall + 1 };
}

export function currentTurn(match) {
  return turn(match.index, match.walls);
}
