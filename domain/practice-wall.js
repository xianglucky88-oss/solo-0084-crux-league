// 脚点练习墙：坐标与验收场景一一对应。
// H0 为当前手握点；F0 是帮选手向右（+x）借力的脚点；
// R1/L1 是同一抓姿（薄边 edge）的一对普通点；R2/R3 是右侧更远的普通点。
export const practiceWall = Object.freeze({
  id: 'practice-foot',
  name: '脚点练习墙',
  grade: 'slope',
  overhang: 0,
  footwork: true,
  holds: Object.freeze([
    Object.freeze({ id: 'H0', x: 0, y: 2, grip: 'jug', role: 'start', note: '当前手握点' }),
    Object.freeze({
      id: 'F0', x: -0.8, y: 0.7, grip: 'edge', role: 'foot', note: '向右借力的脚点',
      assist: Object.freeze({ axis: Object.freeze({ x: 1, y: 0 }), lever: 0.5, label: '向右' }),
    }),
    Object.freeze({ id: 'R1', x: 2, y: 4, grip: 'edge', role: 'move', note: '右侧第一个普通点' }),
    Object.freeze({ id: 'L1', x: -2, y: 4, grip: 'edge', role: 'move', note: '左侧同抓姿普通点' }),
    Object.freeze({ id: 'R2', x: 3.2, y: 3.2, grip: 'edge', role: 'move', note: '右侧 (3.2,3.2) 普通点' }),
    Object.freeze({ id: 'R3', x: 6.5, y: 4.4, grip: 'edge', role: 'move', note: '右侧 (6.5,4.4) 普通点' }),
  ]),
});

export const practiceWalls = Object.freeze([practiceWall]);
