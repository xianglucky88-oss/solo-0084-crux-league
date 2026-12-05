import { replay } from './replay.js';
import { replayV2 } from './replay-v2.js';

export function replayFrame(match, count) {
  if (!Number.isInteger(count) || count < 0 || count > match.events.length) throw new Error('复盘位置不在动作记录内。');
  const events = match.events.slice(0, count);
  // 逐步复盘必须与存档/继续使用同一套规则，才能重现“只触顶一手”的那一刻。
  return match.rules === 'two-hand' ? replayV2(events) : replay(events);
}
