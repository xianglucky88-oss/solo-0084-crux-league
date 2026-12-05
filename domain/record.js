import { replay } from './replay.js';
import { standings } from './ranking.js';
import { restorePractice, PRACTICE_FORMAT } from './practice-record.js';

export function serialize(match) {
  return JSON.stringify({ format: 'crux-league-1', events: match.events, standings: standings(match.marks) }, null, 2);
}

export function restore(text) {
  if (typeof text !== 'string' || text.length > 32000) throw new Error('记录文件太大。');
  let record;
  try { record = JSON.parse(text); } catch { throw new Error('记录文件不是有效的 JSON。'); }
  if (record?.format !== 'crux-league-1') throw new Error('记录版本不受支持。');
  return replay(record.events);
}

// 加载入口：按格式还原比赛或脚点练习会话。
export function restoreAny(text) {
  let format;
  try { format = JSON.parse(text)?.format; } catch { format = undefined; }
  if (format === PRACTICE_FORMAT) return { kind: 'practice', session: restorePractice(text) };
  return { kind: 'match', match: restore(text) };
}
