import { openMatch, play } from './match.js';

export function replay(events, options = {}) {
  if (!Array.isArray(events) || events.length > 240) throw new Error('比赛动作记录不在允许范围内。');
  let match = openMatch(options);
  for (const event of events) {
    if (!event || typeof event !== 'object') throw new Error('比赛包含无效动作。');
    match = play(match, event);
  }
  return match;
}
