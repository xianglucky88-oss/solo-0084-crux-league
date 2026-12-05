// 双手控制规则中的手别。事件与状态一律使用 'L'（左手）/ 'R'（右手）。
export const HANDS = Object.freeze(['L', 'R']);
export const handName = Object.freeze({ L: '左手', R: '右手' });

export function isHand(value) {
  return value === 'L' || value === 'R';
}

export function assertHand(value) {
  if (!isHand(value)) throw new Error('每次移动必须明确是左手还是右手。');
  return value;
}

export function otherHand(hand) {
  return hand === 'L' ? 'R' : 'L';
}

// 一次尝试开始时，两只手都从起点岩点握住（起点岩点允许并握）。
export function initialHands(wall) {
  const start = wall.holds.find(point => point.role === 'start');
  if (!start) throw new Error('岩壁缺少起点岩点。');
  return Object.freeze({ L: start.id, R: start.id });
}

export function topHold(wall) {
  const top = wall.holds.find(point => point.role === 'top');
  if (!top) throw new Error('岩壁缺少顶点岩点。');
  if (!top.dual) throw new Error('顶点岩点必须允许双手并握。');
  return top;
}
