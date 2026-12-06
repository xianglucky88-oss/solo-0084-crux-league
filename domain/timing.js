// 轮转墙的拍位与接触时刻。一拍分成 64 个等分时刻，时刻 64 即拍末。
export const ticksPerBeat = 64;

export function isRotating(wall) {
  return Boolean(wall?.rotating);
}

export function beatLimit(wall) {
  if (!Number.isInteger(wall?.limit) || wall.limit < 1 || wall.limit > 12) {
    throw new Error('尝试拍数上限必须在一到十二拍之间。');
  }
  return wall.limit;
}

function trackOf(wall, id) {
  const point = wall.holds.find(value => value.id === id);
  if (!point || !Array.isArray(point.positions)) throw new Error('岩点不在当前轮转墙上。');
  return point;
}

function between(start, end, tick) {
  const ratio = tick / ticksPerBeat;
  return {
    x: start.x + (end.x - start.x) * ratio,
    y: start.y + (end.y - start.y) * ratio,
  };
}

// 拍位 k 的拍末位置就是positions[k]；拍内按上一拍末到本拍末匀速移动。
export function positionAt(wall, id, beat, tick = ticksPerBeat) {
  const point = trackOf(wall, id);
  if (point.role === 'start') {
    const origin = point.positions[0];
    if (!origin) throw new Error('起攀点必须伸出。');
    return { x: origin.x, y: origin.y };
  }
  if (!Number.isInteger(beat) || beat < 0) throw new Error('拍位不在允许范围内。');
  if (!Number.isInteger(tick) || tick < 0 || tick > ticksPerBeat) throw new Error('接触时刻必须在一到六十四之间。');
  const track = point.positions;
  const start = track[beat - 1] ?? track[beat];
  const end = track[beat] ?? track[beat - 1];
  if (!start || !end) return null;
  return between(start, end, tick);
}

// 拍末必须伸出；抓握后选手随落点移到拍末位置。
export function exposedAtEnd(wall, id, beat) {
  const point = trackOf(wall, id);
  if (point.role === 'start') return true;
  return Boolean(point.positions[beat]);
}

// 休息要求整拍都伸出：本拍开始时在，拍末仍在。
export function exposedThroughout(wall, id, beat) {
  const point = trackOf(wall, id);
  if (point.role === 'start') return true;
  return Boolean(point.positions[beat - 1] && point.positions[beat]);
}

// 未指定接触时刻时只在拍末（第 64 个时刻）可接触。
export function contactWindow(wall, id, beat) {
  const window = wall.timing?.[id]?.[beat] ?? [ticksPerBeat, ticksPerBeat];
  const from = Math.max(1, Math.min(ticksPerBeat, Math.floor(window[0])));
  const to = Math.max(from, Math.min(ticksPerBeat, Math.floor(window[1])));
  return { from, to };
}

export function ticksIn(window) {
  const ticks = [];
  for (let tick = window.from; tick <= window.to; tick++) ticks.push(tick);
  return ticks;
}

export function describeTick(beat, tick) {
  return `第 ${beat} 拍 · 时刻 ${tick}`;
}
