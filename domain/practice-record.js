import { openPractice, practicePlay } from './practice.js';
import { practiceWall } from './practice-wall.js';

export const PRACTICE_FORMAT = 'crux-practice-1';

// 练习记录同样只存动作事件；站姿与可执行动作由事件重放确定性还原。
export function serializePractice(session) {
  return JSON.stringify({ format: PRACTICE_FORMAT, wall: session.wall.id, events: session.events }, null, 2);
}

export function restorePractice(text) {
  if (typeof text !== 'string' || text.length > 32000) throw new Error('记录文件太大。');
  let record;
  try {
    record = JSON.parse(text);
  } catch {
    throw new Error('记录文件不是有效的 JSON。');
  }
  if (record?.format !== PRACTICE_FORMAT) throw new Error('练习记录版本不受支持。');
  if (record.wall !== practiceWall.id) throw new Error('练习记录对应的岩壁不存在。');
  if (!Array.isArray(record.events) || record.events.length > 240) {
    throw new Error('练习动作记录不在允许范围内。');
  }
  let session = openPractice();
  for (const event of record.events) {
    if (!event || typeof event !== 'object') throw new Error('练习记录包含无效动作。');
    session = practicePlay(session, event);
  }
  return session;
}
