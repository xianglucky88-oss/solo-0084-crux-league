import { walls as builtinWalls } from './walls.js';

export const GRIPS = Object.freeze(['jug', 'edge', 'pinch']);
export const SLOPES = Object.freeze([
  { overhang: 0, grade: 'slope', name: '缓坡' },
  { overhang: 1, grade: 'corner', name: '转角' },
  { overhang: 2, grade: 'overhang', name: '仰角' },
]);

// 布线台编辑范围：坐标用网格单位，与发布检查的距离公式同一套尺度。
export const EDIT_LIMITS = Object.freeze({ x: [0, 9], y: [0, 12] });
export const MOVE_STEP = 1;

function practiceWall(id, name, rows, overhang = 0) {
  const grade = SLOPES[overhang]?.grade ?? 'slope';
  return Object.freeze({
    id, name, grade, overhang, practice: true,
    holds: Object.freeze(rows.map(([x, y, grip, role = 'move'], index) =>
      Object.freeze({ id: `P${index}`, x, y, grip, role }))),
  });
}

// 分叉练习墙：
//  P0 起点。左侧 P1-P2-P3-P4 是跳数最少的直上线路（四跳、总耗力 15 > 上限 12），
//  在十二格上限下会在顶点前耗尽握力；右侧 P5-P6(大把手休息点)-P7-P8-P4 绕道路线
//  多一跳，但可在 P6 休息一次，最低起攀握力 9 即可登顶。
export const forkWall = practiceWall('fork-practice', '分叉练习墙', [
  [4, 0, 'jug', 'start'],
  [2, 2, 'pinch'],
  [1, 4, 'pinch'],
  [2, 7, 'pinch'],
  [3, 10, 'pinch', 'top'],
  [6, 2, 'edge'],
  [7, 4, 'jug'],
  [6, 6, 'edge'],
  [5, 8, 'edge'],
], 0);

// 内置比赛三面墙也可以载入布线台作为修改底稿；编辑发生在副本上，不影响比赛素材。
export const studioSamples = Object.freeze([
  { id: forkWall.id, name: `${forkWall.name}（核对用分叉墙）`, wall: forkWall },
  ...builtinWalls.map(wall => ({ id: `edit-${wall.id}`, name: `${wall.name}（比赛墙副本）`, wall })),
]);

export function cloneWall(wall) {
  return {
    ...wall,
    holds: wall.holds.map(point => ({ ...point })),
  };
}

export function loadSample(sampleId) {
  const sample = studioSamples.find(item => item.id === sampleId);
  if (!sample) throw new Error('练习墙样本不存在。');
  return cloneWall(sample.wall);
}

function assertPoint(wall, id) {
  const point = wall.holds.find(item => item.id === id);
  if (!point) throw new Error('岩点不在当前练习墙上。');
  return point;
}

function clamp(value, [min, max]) {
  return Math.min(max, Math.max(min, value));
}

function roundStep(value, step) {
  return Math.round(value / step) * step;
}

/** 移动岩点：允许布线员自由放置（向上够点规则在发布检查中强制），坐标限制在画板内。 */
export function moveHold(wall, id, x, y, options = {}) {
  assertPoint(wall, id);
  if (!Number.isFinite(x) || !Number.isFinite(y)) throw new Error('岩点坐标必须是数字。');
  const step = options.step === undefined ? MOVE_STEP : options.step;
  const snap = value => (step ? roundStep(value, step) : value);
  const nx = clamp(snap(x), EDIT_LIMITS.x);
  const ny = clamp(snap(y), EDIT_LIMITS.y);
  return { ...wall, holds: wall.holds.map(point => (point.id === id ? { ...point, x: nx, y: ny } : point)) };
}

export function nudgeHold(wall, id, dx, dy) {
  const point = assertPoint(wall, id);
  return moveHold(wall, id, point.x + dx, point.y + dy);
}

export function setHoldGrip(wall, id, grip) {
  assertPoint(wall, id);
  if (!GRIPS.includes(grip)) throw new Error('抓姿只能是大把手、薄边或捏点。');
  return { ...wall, holds: wall.holds.map(point => (point.id === id ? { ...point, grip } : point)) };
}

export function setSlope(wall, overhang) {
  const slope = SLOPES.find(item => item.overhang === overhang);
  if (!slope) throw new Error('坡度只能是缓坡、转角或仰角。');
  return { ...wall, overhang: slope.overhang, grade: slope.grade };
}

/** 编辑稿是否与某个已发布快照不同（用于提示重新检查/发布）。 */
export function sameWall(a, b) {
  if (!a || !b || a.id !== b.id || a.overhang !== b.overhang || a.holds.length !== b.holds.length) return false;
  return a.holds.every((point, index) => {
    const other = b.holds[index];
    return other && point.id === other.id && point.x === other.x && point.y === other.y
      && point.grip === other.grip && point.role === other.role;
  });
}
