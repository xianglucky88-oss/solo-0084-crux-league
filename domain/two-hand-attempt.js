import { capacity } from './load.js';
import { initialHands } from './hands.js';

// 双手规则（记录格式 crux-league-2）的尝试状态。
// hands 记录每只手“正在握住”的岩点；移动可达性只从移动手自己的位置计算。
export function startTwoHandAttempt(wall, number) {
  const hands = initialHands(wall);
  const startId = hands.L;
  return {
    generation: 2,
    number,
    hands: { ...hands },
    at: startId, // 便于旧视图/摘要读取的当前代表点
    stamina: capacity,
    zone: false, // 是否已有被手控制确认的区点
    zones: [], // 已确认的区点岩点 id（去重，按首次确认顺序）
    rested: [], // 已休息过的岩点 id（同一岩点不能重复休息）
    path: [startId], // 按事件顺序追加的所有落点（含双手移动与回退）
    handPath: { L: [startId], R: [startId] },
    state: 'climbing', // climbing | topOne | topped | dropped
    topHand: null, // 只触顶一手时，先触顶的手；并握登顶或下墙后按状态流转
    spent: 0, // 双手移动累计消耗的握力
  };
}
