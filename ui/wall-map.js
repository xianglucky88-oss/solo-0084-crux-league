import { connections } from '../domain/route-map.js';
import { svg } from './svg-node.js';

const HAND_COLORS = { L: '#5b8def', R: '#e07a5f' };

function handBadge(map, hand, cx, cy) {
  const offsetX = hand === 'L' ? -13 : 13;
  const bx = cx + offsetX;
  const by = cy + 25;
  const badge = svg('circle', { cx: bx, cy: by, r: 10, fill: HAND_COLORS[hand], stroke: '#0d111a', 'stroke-width': 1.5 });
  const text = svg('text', { x: bx, y: by + 4, 'text-anchor': 'middle', fill: '#ffffff', 'font-size': 12, 'font-weight': 700 });
  text.textContent = hand === 'L' ? '左' : '右';
  map.append(badge, text);
}

export function wallMap(panel, wall, attempt, choices, onMove) {
  panel.replaceChildren();
  if (!wall) return;
  const map = svg('svg', { viewBox: '0 0 460 392', 'aria-label': wall.name });
  const pos = point => [48 + point.x * 42, 350 - point.y * 34];
  const twoHand = attempt?.generation === 2;

  for (const { from, to } of connections(wall)) {
    const [x1, y1] = pos(from), [x2, y2] = pos(to);
    map.append(svg('line', { x1, y1, x2, y2, stroke: '#786753', 'stroke-dasharray': '3 6' }));
  }

  // 墙面指定的回握边：单独用暖色实线标出。
  if (wall.returnEdge?.to) {
    const from = wall.holds.find(point => point.id === wall.returnEdge.from);
    const to = wall.holds.find(point => point.id === wall.returnEdge.to);
    if (from && to) {
      const [x1, y1] = pos(from), [x2, y2] = pos(to);
      map.append(svg('line', { x1, y1, x2, y2, stroke: '#ff8c42', 'stroke-width': 3, 'stroke-dasharray': '7 5', 'stroke-linecap': 'round' }));
    }
  }

  for (const point of wall.holds) {
    const [cx, cy] = pos(point);
    const affordable = choices.some(choice => choice.id === point.id && choice.cost <= (attempt?.stamina ?? 0));
    const onHand = twoHand && Object.values(attempt.hands).includes(point.id);
    const topOne = twoHand && attempt.state === 'topOne' && point.role === 'top';
    const currentSingle = !twoHand && point.id === attempt?.at;

    let fill = '#9a7765';
    if (currentSingle || onHand) fill = '#ffdd80';
    if (affordable) fill = '#9adfbb';
    if (topOne) fill = '#ffd166';

    const radius = point.role === 'move' ? 13 : 17;
    const dot = svg('circle', {
      cx, cy, r: radius, fill,
      stroke: topOne ? '#ff8c42' : '#3a2c24',
      'stroke-width': topOne ? 4 : 2,
    });
    if (affordable) dot.addEventListener('click', () => onMove(point.id));
    map.append(dot);

    // 允许并握的岩点：青色双环标记（顶点必然有此环）。
    if (point.dual) {
      map.append(svg('circle', { cx, cy, r: radius + 4, fill: 'none', stroke: '#91e5ce', 'stroke-width': 1.6, 'stroke-dasharray': '3 3' }));
    }

    const label = svg('text', { x: cx + 20, y: cy + 4, fill: '#eee0ce' });
    label.textContent = point.role === 'top' ? '顶' : point.role === 'zone' ? '区' : point.id;
    map.append(label);

    if (twoHand) {
      for (const hand of ['L', 'R']) if (attempt.hands[hand] === point.id) handBadge(map, hand, cx, cy);
    }
  }
  panel.append(map);
}
