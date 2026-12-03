export function recordMark(turn, attempt) {
  return { wall: turn.wall.id, athlete: turn.athlete, number: attempt.number,
    top: attempt.state === 'topped', zone: attempt.zone, path: [...attempt.path], stamina: attempt.stamina };
}

export function marksFor(entries, athlete, wall) {
  const attempts = entries.filter(entry => entry.athlete === athlete && entry.wall === wall);
  return { attempts, firstTop: attempts.find(mark => mark.top)?.number ?? 0,
    firstZone: attempts.find(mark => mark.zone)?.number ?? 0 };
}
