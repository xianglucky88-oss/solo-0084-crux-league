import { replayRecord } from './replay.js';
import { standings } from './ranking.js';
import { fixedWalls, snapshotWalls } from './walls.js';

const sizeLimit = 64000;

export function serialize(match) {
  return JSON.stringify({
    format: 'crux-league-2',
    walls: snapshotWalls(match.walls),
    events: match.events,
    standings: standings(match.marks, match.walls),
  }, null, 2);
}

export function restore(text) {
  if (typeof text !== 'string' || text.length > sizeLimit) throw new Error('记录文件太大。');
  let record;
  try { record = JSON.parse(text); } catch { throw new Error('记录文件不是有效的 JSON。'); }
  // 旧记录没有岩壁快照：按原先的三面固定墙重放，结果保持不变。
  if (record?.format === 'crux-league-1') {
    if (!Array.isArray(record.events)) throw new Error('比赛包含无效动作。');
    return replayRecord(record.events, snapshotWalls(fixedWalls));
  }
  if (record?.format !== 'crux-league-2') throw new Error('记录版本不受支持。');
  return replayRecord(record.events, record.walls);
}
