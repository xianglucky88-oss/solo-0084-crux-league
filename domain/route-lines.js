import { connections } from './route-map.js';

// 观线赛中正式标出的允许走法。默认采用全部可达向上连线；
// 个别岩壁会把某些可达连线（如分叉点连线）从标线中剔除。
const hiddenEdges = Object.freeze({
  // 蕨脊新增普通抓点 P7 的所有连线均不标，右线通往顶点的连线保留。
  fern: new Set(['P7']),
});

export function routeLines(wall) {
  const hidden = hiddenEdges[wall.id];
  return connections(wall).filter(({ from, to }) =>
    !hidden || (!hidden.has(from.id) && !hidden.has(to.id)));
}

export function isMarkedLine(wall, fromId, toId) {
  return routeLines(wall).some(edge => edge.from.id === fromId && edge.to.id === toId);
}
