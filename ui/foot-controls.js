import { node } from './dom.js';

// 脚点踩放面板：未启用脚点的岩壁明确提示走原规则；练习墙给出踩上/抬离动作。
// locked（复盘观看中）时只展示当前站姿，不提供可点击动作。
export function showFootControls(panel, view, act, locked = false) {
  panel.replaceChildren();
  if (!view?.wall?.footwork) {
    const hint = node('span', '当前岩壁未启用脚点，仍按原规则攀爬。');
    hint.className = 'foot-off';
    panel.append(hint);
    return;
  }
  const { stanceFoot = null, footChoices = [] } = view;
  if (stanceFoot) {
    const lift = node('button', `抬离脚点 ${stanceFoot}`, { type: 'button', disabled: locked });
    lift.className = 'foot-lift';
    lift.onclick = () => act({ kind: 'unfoot' });
    panel.append(lift);
  }
  for (const foot of footChoices) {
    const label = foot.direction ? `踩上 ${foot.id}（${foot.direction}借力）` : `踩上脚点 ${foot.id}`;
    const button = node('button', label, { type: 'button', disabled: locked });
    button.setAttribute('aria-pressed', String(stanceFoot === foot.id));
    if (stanceFoot === foot.id) button.classList.add('foot-active');
    button.onclick = () => act({ kind: 'foot', target: foot.id });
    panel.append(button);
  }
  if (!stanceFoot && footChoices.length === 0) {
    panel.append(node('span', '当前手点附近没有可踩的脚点。'));
  }
}
