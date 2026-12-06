import { replayRecord } from './replay.js';
import { snapshotWalls } from './walls.js';

// 回放沿用当前对局保存的岩壁快照，保留当时的接触时刻、拍位与成绩。
export function replayFrame(match, count) {
  if (!Number.isInteger(count) || count < 0 || count > match.events.length) throw new Error('复盘位置不在动作记录内。');
  return replayRecord(match.events.slice(0, count), snapshotWalls(match.walls));
}
