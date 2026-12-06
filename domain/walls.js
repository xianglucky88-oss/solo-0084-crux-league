function fixedWall(id, name, rows, overhang, limit = 12) {
  const grades = ['slope', 'corner', 'overhang'];
  return Object.freeze({
    id, name, grade: grades[overhang], overhang, limit, rotating: false,
    holds: Object.freeze(rows.map(([x, y, grip, role = 'move'], index) =>
      Object.freeze({ id: `P${index}`, x, y, grip, role }))),
  });
}

export function rotatingWall(id, name, holds, overhang, limit) {
  const grades = ['slope', 'corner', 'overhang'];
  return Object.freeze({
    id, name, grade: grades[overhang], overhang, limit, rotating: true,
    holds: Object.freeze(holds.map((point, index) => Object.freeze({
      id: `P${index}`, grip: point.grip, role: point.role ?? 'move',
      positions: Object.freeze(point.positions.map(value => value ? Object.freeze({ x: value[0], y: value[1] }) : null)),
    }))),
    timing: Object.freeze(Object.fromEntries(holds.map((point, index) =>
      [`P${index}`, Object.freeze(Object.fromEntries(Object.entries(point.timing ?? {}).map(([beat, range]) =>
        [beat, Object.freeze([...range])])))]))),
  });
}

// 旧赛程使用过的三面固定墙；旧格式记录始终按这组墙重放，保证旧记录结果不变。
export const fixedWalls = Object.freeze([
  fixedWall('fern', '蕨脊', [[4, 0, 'jug', 'start'], [3, 2, 'jug'], [6, 2, 'edge'], [2, 4, 'edge'], [5, 4, 'jug', 'zone'], [6, 6, 'pinch'], [4, 8, 'edge', 'top']], 0),
  fixedWall('chalk', '粉白角', [[2, 0, 'jug', 'start'], [3, 2, 'edge'], [5, 3, 'jug'], [2, 4, 'pinch'], [6, 5, 'edge', 'zone'], [4, 7, 'jug'], [5, 9, 'pinch', 'top']], 1),
  fixedWall('cap', '帽檐', [[7, 0, 'jug', 'start'], [6, 2, 'edge'], [4, 3, 'jug'], [7, 4, 'pinch'], [3, 5, 'edge', 'zone'], [5, 6, 'jug'], [3, 8, 'pinch', 'top']], 2),
]);

// 两拍上限的平缓轮转墙：第零拍起攀，区点在两端之间循环，顶点只在末拍拍末开放。
export const turningWall = rotatingWall('turning', '回廊', [
  { grip: 'jug', role: 'start', positions: [[0, 0]] },
  { grip: 'jug', role: 'zone', positions: [[-4, 2], [4, 2], null], timing: { 1: [1, 64] } },
  { grip: 'edge', role: 'top', positions: [null, null, [4, 5]], timing: { 2: [64, 64] } },
], 0, 2);

// 当前赛程把第三面固定墙替换为轮转墙；前两面普通固定墙照常使用。
export const walls = Object.freeze([fixedWalls[0], fixedWalls[1], turningWall]);

export function snapshotWalls(wallSet) {
  return wallSet.map(wall => wall.rotating
    ? { kind: 'rotating', id: wall.id, name: wall.name, overhang: wall.overhang, limit: wall.limit,
      holds: wall.holds.map(point => ({ id: point.id, grip: point.grip, role: point.role,
        positions: point.positions.map(value => value ? [value.x, value.y] : null),
        timing: wall.timing[point.id] ?? {} })) }
    : { kind: 'fixed', id: wall.id, name: wall.name, overhang: wall.overhang, limit: wall.limit,
      holds: wall.holds.map(point => ({ id: point.id, x: point.x, y: point.y, grip: point.grip, role: point.role })) });
}

export function wallsFromSnapshot(snapshot) {
  if (!Array.isArray(snapshot) || !snapshot.length) throw new Error('记录缺少岩壁数据。');
  return Object.freeze(snapshot.map(wall => wall?.kind === 'rotating'
    ? rotatingWall(wall.id, wall.name, wall.holds.map(point => ({
        grip: point.grip, role: point.role, positions: point.positions,
        timing: Object.fromEntries(Object.entries(point.timing ?? {}).map(([beat, range]) => [beat, [...range]])),
      })), wall.overhang, wall.limit)
    : fixedWall(wall.id, wall.name, wall.holds.map(point => [point.x, point.y, point.grip, point.role]), wall.overhang, wall.limit)));
}
