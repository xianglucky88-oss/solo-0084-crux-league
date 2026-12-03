import { connections } from '../domain/route-map.js';
import { svg } from './svg-node.js';

export function wallMap(panel, wall, attempt, choices, onMove) {
  panel.replaceChildren();
  if (!wall) return;
  const map = svg('svg', { viewBox: '0 0 460 390', 'aria-label': wall.name });
  const pos = point => [48 + point.x * 42, 350 - point.y * 34];
  for (const { from, to } of connections(wall)) {
    const [x1,y1] = pos(from), [x2,y2] = pos(to);
    map.append(svg('line', { x1, y1, x2, y2, stroke: '#786753', 'stroke-dasharray': '3 6' }));
  }
  for (const point of wall.holds) {
    const [cx,cy] = pos(point);
    const allowed = choices.some(choice => choice.id === point.id && choice.cost <= attempt.stamina);
    const dot = svg('circle', { cx, cy, r: point.role === 'move' ? 13 : 17,
      fill: point.id === attempt.at ? '#ffdd80' : allowed ? '#9adfbb' : '#9a7765', stroke: '#3a2c24', 'stroke-width': 2 });
    if (allowed) dot.addEventListener('click', () => onMove(point.id));
    const label = svg('text', { x: cx + 20, y: cy + 4, fill: '#eee0ce' });
    label.textContent = point.role === 'top' ? '顶' : point.role === 'zone' ? '区' : point.id;
    map.append(dot, label);
  }
  panel.append(map);
}
