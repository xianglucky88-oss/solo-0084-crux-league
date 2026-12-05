import { connections } from '../domain/route-map.js';
import { gripName } from '../domain/holds.js';
import { svg } from './svg-node.js';

export const STUDIO_VIEW = { width: 470, height: 452 };

// 与 domain/studio.js 的 EDIT_LIMITS（x 0..9，y 0..12）对应。
export function projectHold(point) {
  return [52 + point.x * 44, 410 - point.y * 30];
}

const GRIP_FILL = Object.freeze({ jug: '#e3c07a', edge: '#9adfbb', pinch: '#e08a7d' });
const ROLE_NAME = Object.freeze({ start: '起点', zone: '区点', top: '顶点', move: '岩点' });

function eventToWallCoords(map, event) {
  const rect = typeof map.getBoundingClientRect === 'function'
    ? map.getBoundingClientRect()
    : { left: 0, top: 0, width: STUDIO_VIEW.width, height: STUDIO_VIEW.height };
  const sx = ((event.clientX - rect.left) / (rect.width || STUDIO_VIEW.width)) * STUDIO_VIEW.width;
  const sy = ((event.clientY - rect.top) / (rect.height || STUDIO_VIEW.height)) * STUDIO_VIEW.height;
  return [(sx - 52) / 44, (410 - sy) / 30];
}

/**
 * 布线台墙面渲染。
 * state: { selectedId, trial, choices }
 * handlers: { onSelect(id), onMove(id), onCommitDrag(id, x, y) }
 * 拖动过程中只做视觉跟随，松手时才提交坐标并重绘，避免拖拽中重建 DOM。
 */
export function renderStudioWall(panel, wall, state, handlers) {
  panel.replaceChildren();
  const map = svg('svg', { viewBox: `0 0 ${STUDIO_VIEW.width} ${STUDIO_VIEW.height}`, 'aria-label': `${wall.name}布线墙` });
  const trial = state.trial ?? null;
  const choices = state.choices ?? [];

  for (const { from, to } of connections(wall)) {
    const [x1, y1] = projectHold(from);
    const [x2, y2] = projectHold(to);
    map.append(svg('line', { x1, y1, x2, y2, stroke: '#786753', 'stroke-width': 1.5, 'stroke-dasharray': '3 6' }));
  }

  const visuals = new Map();
  let dragId = null;
  let dragCircle = null;
  let dragLabel = null;
  let dragStart = null;
  let dragMoved = false;
  const DRAG_THRESHOLD = 5;

  map.addEventListener('pointermove', event => {
    if (!dragId || !dragCircle) return;
    if (dragStart && Math.hypot(event.clientX - dragStart.x, event.clientY - dragStart.y) > DRAG_THRESHOLD) dragMoved = true;
    if (!dragMoved) return;
    const [x, y] = eventToWallCoords(map, event);
    const [cx, cy] = projectHold({ x, y });
    dragCircle.setAttribute('cx', String(cx));
    dragCircle.setAttribute('cy', String(cy));
    if (dragLabel) {
      dragLabel.setAttribute('x', String(cx + 20));
      dragLabel.setAttribute('y', String(cy + 4));
    }
    event.preventDefault?.();
  });
  const endDrag = event => {
    if (!dragId) return;
    const id = dragId;
    const wasMoved = dragMoved;
    const [x, y] = eventToWallCoords(map, event);
    dragId = null;
    dragCircle = null;
    dragLabel = null;
    dragStart = null;
    dragMoved = false;
    if (wasMoved) handlers.onCommitDrag?.(id, x, y);
    // 未超过阈值视为点击：交给 circle 的 click 处理选中，避免点击触发一次移动提交。
  };
  map.addEventListener('pointerup', endDrag);
  map.addEventListener('pointercancel', () => { dragId = null; dragCircle = null; dragLabel = null; dragStart = null; dragMoved = false; });

  for (const point of wall.holds) {
    const [cx, cy] = projectHold(point);
    const isCurrent = trial?.at === point.id;
    const choice = choices.find(item => item.id === point.id);
    const affordable = Boolean(choice && trial && choice.cost <= trial.stamina);
    const selected = !trial && state.selectedId === point.id;
    const radius = point.role === 'move' ? 13 : 17;
    const fill = isCurrent ? '#ffdd80' : affordable ? '#9adfbb' : (GRIP_FILL[point.grip] ?? '#9a7765');
    const circle = svg('circle', {
      cx, cy, r: radius, fill,
      stroke: selected ? '#f4f1e6' : '#3a2c24',
      'stroke-width': selected ? 4 : 2,
    });
    circle.style.cursor = trial ? (affordable ? 'pointer' : 'default') : 'grab';
    const title = svg('title', {});
    title.textContent = `${point.id} · ${ROLE_NAME[point.role] ?? '岩点'} · ${gripName[point.grip]} · (${point.x}, ${point.y})`;
    circle.append(title);

    const label = svg('text', { x: cx + radius + 6, y: cy + 4, fill: '#f3e7d5', 'font-size': '13' });
    label.textContent = point.role === 'top' ? '顶' : point.role === 'zone' ? '区' : point.id;

    circle.addEventListener('click', () => {
      if (trial) {
        if (affordable) handlers.onMove?.(point.id);
        return;
      }
      handlers.onSelect?.(point.id);
    });

    circle.addEventListener('pointerdown', event => {
      if (trial) return;
      dragId = point.id;
      dragCircle = circle;
      dragLabel = label;
      dragStart = { x: event.clientX ?? 0, y: event.clientY ?? 0 };
      dragMoved = false;
      try { circle.setPointerCapture?.(event.pointerId); } catch { /* 某些桩环境无捕获 */ }
      event.preventDefault?.();
    });

    visuals.set(point.id, { circle, label });
    map.append(circle, label);
  }

  panel.append(map);
}
