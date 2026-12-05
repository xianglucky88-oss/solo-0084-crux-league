import { connections } from '../domain/route-map.js';
import { svg } from './svg-node.js';

// options.lines: 显式指定要画出的连线（观线赛的本场标线）；缺省画全部可达连线。
// options.numberedOnly: 收起标线后只画带编号岩点，不画任何连线。
// options.at: 高亮当前填报抓点。
export function wallMap(panel, wall, attempt, choices, onMove, options = {}) {
  panel.replaceChildren();
  if (!wall) return;
  const map = svg('svg', { viewBox: '0 0 460 390', 'aria-label': wall.name });
  const pos = point => [48 + point.x * 42, 350 - point.y * 34];
  const lines = options.numberedOnly ? [] : (options.lines ?? connections(wall));
  for (const { from, to } of lines) {
    const [x1, y1] = pos(from), [x2, y2] = pos(to);
    map.append(svg('line', { x1, y1, x2, y2, stroke: '#786753', 'stroke-dasharray': '3 6' }));
  }
  const currentId = options.at ?? attempt?.at;
  for (const point of wall.holds) {
    const [cx, cy] = pos(point);
    const reachable = choices.some(choice => choice.id === point.id && choice.cost <= (attempt?.stamina ?? Infinity));
    const picked = options.pickable && options.pickable.includes(point.id);
    const active = point.id === currentId;
    const fill = active ? '#ffdd80' : reachable || picked ? '#9adfbb' : '#9a7765';
    const dot = svg('circle', { cx, cy, r: point.role === 'move' ? 13 : 17,
      fill, stroke: '#3a2c24', 'stroke-width': 2 });
    if (picked && onMove) dot.addEventListener('click', () => onMove(point.id));
    if (reachable && onMove) dot.addEventListener('click', () => onMove(point.id));
    const label = svg('text', { x: cx + 20, y: cy + 4, fill: '#eee0ce' });
    label.textContent = point.role === 'top' ? '顶' : point.role === 'zone' ? '区' : point.id;
    map.append(dot, label);
  }
  panel.append(map);
}
