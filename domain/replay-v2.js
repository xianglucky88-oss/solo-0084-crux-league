import { openMatchV2, playV2 } from './two-hand-match.js';

export function replayV2(events) {
  if (!Array.isArray(events) || events.length > 240) throw new Error('比赛动作记录不在允许范围内。');
  let match = openMatchV2();
  for (const event of events) {
    if (!event || typeof event !== 'object') throw new Error('比赛包含无效动作。');
    match = playV2(match, event);
  }
  return match;
}
