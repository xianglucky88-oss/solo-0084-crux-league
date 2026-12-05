function wall(id, name, rows, overhang, rules = {}) {
  const grades = ['slope', 'corner', 'overhang'];
  const dualExtra = new Set(rules.dual ?? []);
  const holds = Object.freeze(rows.map(([x, y, grip, role = 'move'], index) => {
    const holdId = `P${index}`;
    // 起点由双手同时出发、顶点按双手规则必须允许并握；其余点由墙面显式标记。
    const dual = role === 'start' || role === 'top' || dualExtra.has(holdId);
    return Object.freeze({ id: holdId, x, y, grip, role, dual });
  }));
  const top = holds.find(point => point.role === 'top');
  const returnTo = rules.returnTo ?? null;
  if (returnTo !== null && !holds.some(point => point.id === returnTo && point.role !== 'top')) {
    throw new Error(`岩壁 ${id} 指定的回握边终点不存在。`);
  }
  // 墙面指定的回握边：先触顶的手只能沿 top -> returnTo 这条边退回。
  const returnEdge = Object.freeze({ from: top.id, to: returnTo ?? top.id });
  return Object.freeze({
    id, name, grade: grades[overhang], overhang, holds, returnEdge,
  });
}

export const walls = Object.freeze([
  // 首壁：P1、P4 为可并握的大把手/区点；顶点 P6 指定沿 P6-P5 回握边退回。
  wall('fern', '蕨脊', [[4, 0, 'jug', 'start'], [3, 2, 'jug'], [6, 2, 'edge'], [2, 4, 'edge'], [5, 4, 'jug', 'zone'], [6, 6, 'pinch'], [4, 8, 'edge', 'top']], 0,
    { dual: ['P1', 'P4'], returnTo: 'P5' }),
  // 粉白角：P2、P5 可并握；顶点 P6 的指定回握边通向 P5。
  wall('chalk', '粉白角', [[2, 0, 'jug', 'start'], [3, 2, 'edge'], [5, 3, 'jug'], [2, 4, 'pinch'], [6, 5, 'edge', 'zone'], [4, 7, 'jug'], [5, 9, 'pinch', 'top']], 1,
    { dual: ['P2', 'P5'], returnTo: 'P5' }),
  // 帽檐：P2、P5 可并握；顶点 P6 有两条向上连边，回握边明确指定为 P6-P5。
  wall('cap', '帽檐', [[7, 0, 'jug', 'start'], [6, 2, 'edge'], [4, 3, 'jug'], [7, 4, 'pinch'], [3, 5, 'edge', 'zone'], [5, 6, 'jug'], [3, 8, 'pinch', 'top']], 2,
    { dual: ['P2', 'P5'], returnTo: 'P5' }),
]);
