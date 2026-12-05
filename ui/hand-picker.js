import { byId } from './dom.js';
import { handName } from '../domain/hands.js';

export function bindHandPicker(onSelect) {
  byId('hand-L').onclick = () => onSelect('L');
  byId('hand-R').onclick = () => onSelect('R');
}

// 每帧刷新手别按钮：显示该手当前握住的岩点；复盘/旧记录/终场时禁用。
export function refreshHandPicker({ hand, attempt, disabled }) {
  for (const value of ['L', 'R']) {
    const button = byId(`hand-${value}`);
    if (!button) continue;
    button.setAttribute('aria-pressed', String(hand === value));
    button.disabled = Boolean(disabled);
    const at = attempt?.hands?.[value];
    button.textContent = `${handName[value]}${at ? ` · ${at}` : ''}`;
  }
  const pos = byId('hand-pos');
  if (pos) {
    if (attempt?.state === 'topOne' && attempt.topHand) {
      const waiting = attempt.topHand === 'L' ? 'R' : 'L';
      pos.textContent = `仅${handName[attempt.topHand]}触顶，等待${handName[waiting]}并握`;
      pos.dataset.state = 'top-one';
    } else {
      pos.textContent = '';
      delete pos.dataset.state;
    }
  }
}
