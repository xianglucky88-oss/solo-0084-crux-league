import { walls } from '../walls.js';

// 蕨脊四次出场核对：前两次从起点左上方的大把手（P1）去区点（P4），
// 后两次经右侧薄边（P2）去区点（P4），之后都走捏点（P5）登顶（P6），不休息。
const viaJug = ['P1', 'P4', 'P5', 'P6'];
const viaEdge = ['P2', 'P4', 'P5', 'P6'];

export const fernWall = walls[0];

export const fernWearConfig = Object.freeze({
  fern: Object.freeze({
    // 大把手抓过一次后额外耗十二点握力：门槛 1，第 2 次起加收。
    P1: Object.freeze({ threshold: 1, extra: 12 }),
    // 区点抓过两次后额外耗三点：门槛 2，第 3 次起加收。
    P4: Object.freeze({ threshold: 2, extra: 3 }),
  }),
});

export const fernPolicy = Object.freeze({
  totalLimit: 1,
  windows: Object.freeze([
    // 第二次前（间隙 1）只允许刷大把手；第四次前（间隙 3）只允许刷区点。
    Object.freeze({ gap: 1, allow: Object.freeze(['P1']) }),
    Object.freeze({ gap: 3, allow: Object.freeze(['P4']) }),
  ]),
});

export const fernAppearances = Object.freeze([
  Object.freeze({ actions: viaJug.map(target => ({ kind: 'move', target })) }),
  Object.freeze({ actions: viaJug.map(target => ({ kind: 'move', target })) }),
  Object.freeze({ actions: viaEdge.map(target => ({ kind: 'move', target })) }),
  Object.freeze({ actions: viaEdge.map(target => ({ kind: 'move', target })) }),
]);

export const fernScenario = Object.freeze({
  wall: fernWall,
  wearConfig: fernWearConfig,
  policy: fernPolicy,
  appearances: fernAppearances,
});
