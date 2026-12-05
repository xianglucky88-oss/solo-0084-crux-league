import { connections } from '../domain/route-map.js';
import { svg } from './svg-node.js';

const WIDTH = 460;
const HEIGHT = 390;

// 比赛三面墙沿用固定投影；出现超出画布的坐标（练习墙含负 x）时改为按范围适配。
function projector(wall) {
  const canonical = point => [48 + point.x * 42, 350 - point.y * 34];
  const overflow = wall.holds.some(point => {
    const [x, y] = canonical(point);
    return x < 22 || x > WIDTH - 26 || y < 22 || y > HEIGHT - 20;
  });
  if (!overflow) return { width: WIDTH, height: HEIGHT, pos: canonical };
  const xs = wall.holds.map(point => point.x);
  const ys = wall.holds.map(point => point.y);
  const minX = Math.min(...xs);
  const maxX = Math.max(...xs);
  const minY = Math.min(...ys);
  const maxY = Math.max(...ys);
  const padX = 48;
  const padY = 46;
  const scaleX = (WIDTH - padX * 2) / (maxX - minX || 1);
  const scaleY = (HEIGHT - padY * 2) / (maxY - minY || 1);
  return {
    width: WIDTH, height: HEIGHT,
    pos: point => [padX + (point.x - minX) * scaleX, HEIGHT - padY - (point.y - minY) * scaleY],
  };
}

function addLabel(map, text, x, y, fill, anchor = 'start') {
  const label = svg('text', { x, y, fill, 'text-anchor': anchor, class: 'hold-label' });
  label.textContent = text;
  map.append(label);
  return label;
}

// 脚点的助力方向箭头（屏幕 y 轴与坐标 y 反向）。
function addAssistArrow(map, foot, pos) {
  const axis = foot.assist?.axis;
  if (!axis) return;
  const [cx, cy] = pos(foot);
  const dx = (axis.x ?? 0) * 30;
  const dy = -(axis.y ?? 0) * 30;
  const x1 = cx + dx * 0.45;
  const y1 = cy + dy * 0.45;
  const x2 = cx + dx;
  const y2 = cy + dy;
  map.append(svg('line', { x1, y1, x2, y2, stroke: '#9fc6ff', 'stroke-width': 2.5, 'stroke-linecap': 'round' }));
  const angle = Math.atan2(dy, dx);
  const size = 7;
  const p1 = [x2, y2];
  const p2 = [x2 - size * Math.cos(angle - 0.4), y2 - size * Math.sin(angle - 0.4)];
  const p3 = [x2 - size * Math.cos(angle + 0.4), y2 - size * Math.sin(angle + 0.4)];
  map.append(svg('polygon', { points: `${p1[0]},${p1[1]} ${p2[0]},${p2[1]} ${p3[0]},${p3[1]}`, fill: '#9fc6ff' }));
}

export function wallMap(panel, wall, attempt, choices, handlers = {}) {
  panel.replaceChildren();
  if (!wall) return;
  const { width, height, pos } = projector(wall);
  const map = svg('svg', { viewBox: `0 0 ${width} ${height}`, 'aria-label': wall.name, role: 'img' });
  const stamina = attempt?.stamina ?? 0;
  const affordable = id => choices.some(choice => choice.id === id && choice.cost <= stamina);
  const assistedIds = new Set(choices.filter(choice => choice.assisted).map(choice => choice.id));
  const footIds = handlers.footIds ?? new Set();
  const stanceFoot = handlers.stanceFoot ?? null;
  const currentHand = attempt ? wall.holds.find(point => point.id === attempt.at) : null;
  const activeFootPoint = stanceFoot ? wall.holds.find(point => point.id === stanceFoot) : null;

  for (const { from, to } of connections(wall)) {
    const [x1, y1] = pos(from);
    const [x2, y2] = pos(to);
    map.append(svg('line', { x1, y1, x2, y2, stroke: '#786753', 'stroke-dasharray': '3 6' }));
  }

  // 踩稳的脚点与当前手点之间画支撑连线。
  if (currentHand && activeFootPoint) {
    const [x1, y1] = pos(currentHand);
    const [x2, y2] = pos(activeFootPoint);
    map.append(svg('line', { x1, y1, x2, y2, stroke: '#ffd166', 'stroke-width': 2, 'stroke-dasharray': '6 5' }));
  }

  for (const point of wall.holds) {
    const [cx, cy] = pos(point);
    const labelRight = cx <= width - 78;
    const labelX = labelRight ? cx + 20 : cx - 20;
    const anchor = labelRight ? 'start' : 'end';

    if (point.role === 'foot') {
      const isActive = point.id === stanceFoot;
      const canStep = footIds.has(point.id);
      const r = 12;
      const marker = svg('polygon', {
        points: `${cx},${cy - r} ${cx + r},${cy} ${cx},${cy + r} ${cx - r},${cy}`,
        fill: isActive ? '#ffd166' : canStep ? '#8ec5ff' : '#5d7fa6',
        stroke: isActive ? '#fff3c4' : '#223044', 'stroke-width': isActive ? 3 : 2,
        class: 'foot-hold',
      });
      const title = svg('title');
      title.textContent = `${point.id} 脚点${point.assist?.label ? `（向${point.assist.label}借力）` : ''}`;
      marker.append(title);
      if (canStep) {
        marker.setAttribute('tabindex', '0');
        marker.addEventListener('click', () => handlers.onStepFoot?.(point.id));
      }
      map.append(marker);
      if (isActive) {
        map.append(svg('circle', { cx, cy, r: r + 5, fill: 'none', stroke: '#ffd166', 'stroke-width': 1.5, 'stroke-dasharray': '4 4' }));
      }
      addAssistArrow(map, point, pos);
      // 脚点标签放在菱形下方，给助力方向箭头留出侧向空间。
      addLabel(map, point.id, cx, cy + 30, isActive ? '#ffe3a1' : '#cfe4ff', 'middle');
      continue;
    }

    const allowed = choices.some(choice => choice.id === point.id);
    const canAfford = affordable(point.id);
    const dot = svg('circle', {
      cx, cy, r: point.role === 'move' ? 13 : 17,
      fill: point.id === attempt?.at ? '#ffdd80' : allowed && canAfford ? '#9adfbb' : '#9a7765',
      stroke: assistedIds.has(point.id) ? '#7fb2ff' : '#3a2c24',
      'stroke-width': assistedIds.has(point.id) ? 4 : 2,
    });
    const title = svg('title');
    title.textContent = point.id + (assistedIds.has(point.id) ? '（脚点同向借力）' : '');
    dot.append(title);
    if (allowed && canAfford) dot.addEventListener('click', () => handlers.onMove?.(point.id));
    map.append(dot);
    const text = point.role === 'top' ? '顶' : point.role === 'zone' ? '区' : point.id;
    addLabel(map, text, labelX, cy + 4, '#eee0ce', anchor);
  }
  panel.append(map);
}
