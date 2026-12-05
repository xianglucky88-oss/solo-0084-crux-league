import { replay } from './replay.js';
import { standings } from './ranking.js';

export function serialize(match) {
  return JSON.stringify({
    format: 'crux-league-2',
    events: match.events,
    wearConfig: match.wearConfig,
    policy: match.policy,
    adoptedPlan: match.adoptedPlan,
    standings: standings(match.marks),
  }, null, 2);
}

export function restore(text) {
  if (typeof text !== 'string' || text.length > 32000) throw new Error('记录文件太大。');
  let record;
  try { record = JSON.parse(text); } catch { throw new Error('记录文件不是有效的 JSON。'); }
  if (record?.format === 'crux-league-1') {
    // 旧赛况仍按原来的规则读回：无磨损、无清刷。
    return replay(record.events, { legacy: true });
  }
  if (record?.format !== 'crux-league-2') throw new Error('记录版本不受支持。');
  return replay(record.events, {
    wearConfig: record.wearConfig ?? null,
    policy: record.policy ?? null,
    adoptedPlan: record.adoptedPlan ?? [],
  });
}
