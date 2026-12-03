export function reachDistance(from, to) {
  return Math.hypot(from.x - to.x, from.y - to.y);
}

export function withinReach(from, to) {
  return to.y > from.y && reachDistance(from, to) <= 3.25;
}
