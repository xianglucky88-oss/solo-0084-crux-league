function wall(id, name, rows, overhang) {
  const grades = ['slope', 'corner', 'overhang'];
  return Object.freeze({
    id, name, grade: grades[overhang], overhang,
    holds: Object.freeze(rows.map(([x, y, grip, role = 'move'], index) =>
      Object.freeze({ id: `P${index}`, x, y, grip, role }))),
  });
}

export const walls = Object.freeze([
  wall('fern', '蕨脊', [[4, 0, 'jug', 'start'], [3, 2, 'jug'], [6, 2, 'edge'], [2, 4, 'edge'], [5, 4, 'jug', 'zone'], [6, 6, 'pinch'], [4, 8, 'edge', 'top'], [4, 6, 'pinch']], 0),
  wall('chalk', '粉白角', [[2, 0, 'jug', 'start'], [3, 2, 'edge'], [5, 3, 'jug'], [2, 4, 'pinch'], [6, 5, 'edge', 'zone'], [4, 7, 'jug'], [5, 9, 'pinch', 'top']], 1),
  wall('cap', '帽檐', [[7, 0, 'jug', 'start'], [6, 2, 'edge'], [4, 3, 'jug'], [7, 4, 'pinch'], [3, 5, 'edge', 'zone'], [5, 6, 'jug'], [3, 8, 'pinch', 'top']], 2),
]);
