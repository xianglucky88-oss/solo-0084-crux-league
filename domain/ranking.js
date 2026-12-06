import { marksFor } from './marks.js';
import { competitors } from './turns.js';
import { walls } from './walls.js';

function score(entries, athlete, wallSet) {
  const marks = wallSet.map(wall => marksFor(entries, athlete, wall.id));
  return {
    athlete, name: competitors[athlete], top: marks.filter(mark => mark.firstTop).length,
    zone: marks.filter(mark => mark.firstZone).length,
    topAttempts: marks.reduce((sum, mark) => sum + mark.firstTop, 0),
    zoneAttempts: marks.reduce((sum, mark) => sum + mark.firstZone, 0),
  };
}

function compare(a, b) {
  return b.top - a.top || b.zone - a.zone || a.topAttempts - b.topAttempts || a.zoneAttempts - b.zoneAttempts;
}

export function standings(entries, wallSet = walls) {
  const sorted = competitors.map((_, index) => score(entries, index, wallSet)).sort(compare);
  return sorted.map((value, index) => ({ ...value, rank: index && compare(sorted[index - 1], value) === 0 ? 1 : index + 1 }));
}
