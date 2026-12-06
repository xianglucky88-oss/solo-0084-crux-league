import { connections } from '../domain/route-map.js';
import { svg } from './svg-node.js';
import { gripPosition } from '../domain/movement.js';
import { positionAt, ticksPerBeat } from '../domain/timing.js';

const fixedPos = point => [48 + point.x * 42, 350 - point.y * 34];
const turningPos = position => [230 + position.x * 42, 330 - position.y * 44];

export function wallMap(panel, wall, attempt, choices, onMove) {
  panel.replaceChildren();
  if (!wall || !attempt) return;
  const map = svg('svg', { viewBox: '0 0 460 390', 'aria-label': wall.name });
  if (wall.rotating) drawTurning(map, wall, attempt, choices, onMove);
  else drawFixed(map, wall, attempt, choices, onMove);
  panel.append(map);
}

function drawFixed(map, wall, attempt, choices, onMove) {
  for (const { from, to } of connections(wall)) {
    const [x1, y1] = fixedPos(from), [x2, y2] = fixedPos(to);
    map.append(svg('line', { x1, y1, x2, y2, stroke: '#786753', 'stroke-dasharray': '3 6' }));
  }
  for (const point of wall.holds) {
    const [cx, cy] = fixedPos(point);
    const allowed = choices.some(choice => choice.id === point.id && choice.cost <= attempt.stamina);
    const dot = svg('circle', { cx, cy, r: point.role === 'move' ? 13 : 17,
      fill: point.id === attempt.at ? '#ffdd80' : allowed ? '#9adfbb' : '#9a7765', stroke: '#3a2c24', 'stroke-width': 2 });
    if (allowed) dot.addEventListener('click', () => onMove(point.id));
    const label = svg('text', { x: cx + 20, y: cy + 4, fill: '#eee0ce' });
    label.textContent = point.role === 'top' ? '顶' : point.role === 'zone' ? '区' : point.id;
    map.append(dot, label);
  }
}

// 轮转墙：黄色圆点是当前实际握点；绿色圆点是本拍可换抓的落点与执行时刻。
function drawTurning(map, wall, attempt, choices, onMove) {
  const held = gripPosition(wall, attempt);
  const [hx, hy] = turningPos(held);
  for (const point of wall.holds) {
    if (point.id === attempt.at) continue;
    const choice = choices.find(value => value.id === point.id);
    const spot = choice ? choice.position : positionAt(wall, point.id, attempt.beat, ticksPerBeat);
    if (!spot) continue;
    const [x, y] = turningPos(spot);
    if (choice) {
      map.append(svg('line', { x1: hx, y1: hy, x2: x, y2: y, stroke: '#786753', 'stroke-dasharray': '3 6' }));
      const allowed = choice.cost <= attempt.stamina;
      const dot = svg('circle', { cx: x, cy: y, r: 13, fill: allowed ? '#9adfbb' : '#6e7a75',
        stroke: '#3a2c24', 'stroke-width': 2 });
      if (allowed) dot.addEventListener('click', () => onMove(point.id));
      map.append(dot);
      const tag = svg('text', { x: x + 18, y: y + 4, fill: allowed ? '#b2edb1' : '#eee0ce' });
      tag.textContent = `${point.role === 'top' ? '顶' : point.role === 'zone' ? '区' : point.id} 时刻 ${choice.tick} · ${choice.cost} 握力`;
      map.append(tag);
    } else {
      map.append(svg('circle', { cx: x, cy: y, r: 9, fill: '#9a7765', stroke: '#3a2c24', 'stroke-width': 2 }));
      const label = svg('text', { x: x + 15, y: y + 4, fill: '#cbbba5' });
      label.textContent = point.id;
      map.append(label);
    }
  }
  map.append(svg('circle', { cx: hx, cy: hy, r: 17, fill: '#ffdd80', stroke: '#3a2c24', 'stroke-width': 3 }));
  const heldLabel = svg('text', { x: hx + 20, y: hy + 4, fill: '#ffdd80' });
  heldLabel.textContent = `实际握 ${attempt.at} (${held.x}, ${held.y})`;
  map.append(heldLabel);
  const status = svg('text', { x: 20, y: 30, fill: '#eee0ce' });
  status.textContent = `下一动作在第 ${attempt.beat} 拍 · 上限 ${wall.limit} 拍`;
  map.append(status);
}
