import { replay } from './replay.js';
import { replayV2 } from './replay-v2.js';
import { RECORD_FORMAT_TWO_HAND } from './two-hand-match.js';
import { standings } from './ranking.js';

export const RECORD_FORMAT_SINGLE_HAND = 'crux-league-1';

export function serialize(match) {
  // 新的双手比赛写 crux-league-2；历史单手比赛（或读回的 v1 记录）保持原格式。
  const format = match.rules === 'two-hand' ? RECORD_FORMAT_TWO_HAND : RECORD_FORMAT_SINGLE_HAND;
  return JSON.stringify({ format, events: match.events, standings: standings(match.marks) }, null, 2);
}

export function restore(text) {
  if (typeof text !== 'string' || text.length > 32000) throw new Error('记录文件太大。');
  let record;
  try { record = JSON.parse(text); } catch { throw new Error('记录文件不是有效的 JSON。'); }
  if (record?.format === RECORD_FORMAT_TWO_HAND) return replayV2(record.events);
  // 原有单手赛况按它当时的规则（crux-league-1）读回：单手触顶即结算换人。
  if (record?.format === RECORD_FORMAT_SINGLE_HAND) return replay(record.events);
  throw new Error('记录版本不受支持。');
}
