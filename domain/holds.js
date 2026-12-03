export const gripCost = Object.freeze({ jug: 1, edge: 2, pinch: 3 });
export const gripName = Object.freeze({ jug: '大把手', edge: '薄边', pinch: '捏点' });

export function hold(wall, id) {
  const value = wall.holds.find(point => point.id === id);
  if (!value) throw new Error('岩点不在当前岩壁上。');
  return value;
}
