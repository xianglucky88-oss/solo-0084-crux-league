import { walls } from './walls.js';

export const attemptsPerWall = 2;
export const competitors = Object.freeze(['青石', '赭石']);
export const scheduleLength = walls.length * competitors.length * attemptsPerWall;

export function turn(index) {
  if (!Number.isInteger(index) || index < 0 || index >= scheduleLength) return null;
  const wallIndex = Math.floor(index / (attemptsPerWall * competitors.length));
  return { wall: walls[wallIndex], athlete: (index + wallIndex) % competitors.length,
    number: Math.floor(index / competitors.length) % attemptsPerWall + 1 };
}
