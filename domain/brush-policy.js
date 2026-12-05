// 清刷策略：每个出场间隙最多刷当时允许处理的一颗岩点，全场刷洗次数另有上限。
// 间隙 i 表示第 i 次出场与第 i+1 次出场之间（i 从 0 开始）。
// 换人也不归零磨损，清刷只重置被刷岩点自己的累计次数。

export function brushPolicy(totalLimit, windows) {
  return Object.freeze({
    totalLimit,
    windows: Object.freeze(windows.map(window => Object.freeze({ gap: window.gap, allow: Object.freeze([...window.allow]) }))),
  });
}

export function windowAt(policy, gap) {
  return policy?.windows.find(window => window.gap === gap) ?? null;
}

export function canBrushAt(policy, gap, holdId) {
  const window = windowAt(policy, gap);
  return Boolean(window && window.allow.includes(holdId));
}

export function brushesUsed(events) {
  return events.filter(event => event.kind === 'brush').length;
}
