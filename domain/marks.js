export function recordMark(turn, attempt) {
  const mark = { wall: turn.wall.id, athlete: turn.athlete, number: attempt.number,
    top: attempt.state === 'topped', zone: attempt.zone, path: [...attempt.path], stamina: attempt.stamina };
  if (Number.isInteger(attempt.beat)) {
    mark.beat = attempt.beat;
    mark.effort = attempt.effort;
    mark.moves = attempt.moves.map(move => ({ ...move }));
  }
  return mark;
}

export function marksFor(entries, athlete, wall) {
  const attempts = entries.filter(entry => entry.athlete === athlete && entry.wall === wall);
  return { attempts, firstTop: attempts.find(mark => mark.top)?.number ?? 0,
    firstZone: attempts.find(mark => mark.zone)?.number ?? 0 };
}
