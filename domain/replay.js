import { openMatch, play } from './match.js';
import { walls as currentWalls, snapshotWalls, wallsFromSnapshot } from './walls.js';

export function replayRecord(events, snapshot) {
  if (!Array.isArray(events) || events.length > 240) throw new Error('比赛动作记录不在允许范围内。');
  let match = openMatch(snapshot ? wallsFromSnapshot(snapshot) : currentWalls);
  for (const event of events) {
    if (!event || typeof event !== 'object') throw new Error('比赛包含无效动作。');
    match = play(match, event);
  }
  return match;
}

export function replay(events, wallSet = currentWalls) {
  return replayRecord(events, snapshotWalls(wallSet));
}
