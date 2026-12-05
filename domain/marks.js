export function recordMark(turn, attempt) {
  const base = { wall: turn.wall.id, athlete: turn.athlete, number: attempt.number,
    top: attempt.state === 'topped', zone: attempt.zone, path: [...attempt.path], stamina: attempt.stamina };
  if (attempt.generation === 2) {
    return {
      ...base,
      rules: 'two-hand',
      zones: [...(attempt.zones ?? [])],
      hands: { ...attempt.hands },
      topHand: attempt.topHand ?? null,
      // 下墙时若仍停在只触顶一手的时刻，记录这一事实，但绝不记登顶。
      oneHandTop: attempt.state === 'dropped' && attempt.topHand !== null,
      effort: attempt.spent ?? 0,
    };
  }
  return base;
}

export function marksFor(entries, athlete, wall) {
  const attempts = entries.filter(entry => entry.athlete === athlete && entry.wall === wall);
  return { attempts, firstTop: attempts.find(mark => mark.top)?.number ?? 0,
    firstZone: attempts.find(mark => mark.zone)?.number ?? 0 };
}
