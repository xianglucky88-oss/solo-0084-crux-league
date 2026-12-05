export const REACH_LIMIT = 3.25;
export const SPAN_LIMIT = 2.8;

export function reachDistance(from, to) {
  return Math.hypot(from.x - to.x, from.y - to.y);
}

export function withinReach(from, to) {
  return to.y > from.y && reachDistance(from, to) <= REACH_LIMIT;
}
