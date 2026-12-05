// 岩点磨损：每个启用磨损的岩点按「墙面 + 编号」独立累计成功抓握次数。
// 达到门槛的那次仍按原耗力，门槛之后的每次抓握才加收额外握力。
// 起攀就位、休息、失败动作不累计；换人不归零；清刷把该点次数清零。

export function emptyWear() {
  return {};
}

export function wallWear(wear, wallId) {
  return wear[wallId] ?? {};
}

export function wearRule(wearConfig, wallId, holdId) {
  return wearConfig?.[wallId]?.[holdId];
}

export function holdCount(wear, wallId, holdId) {
  return wear[wallId]?.[holdId] ?? 0;
}

// 抓握前查询：当前这一次的额外耗力（门槛那次为 0）。
export function extraCost(wearConfig, wear, wallId, holdId) {
  const rule = wearRule(wearConfig, wallId, holdId);
  if (!rule) return 0;
  const count = holdCount(wear, wallId, holdId);
  return count >= rule.threshold ? rule.extra : 0;
}

// 成功抓到后才累计一次。
export function registerGrab(wear, wallId, holdId) {
  const current = wear[wallId] ?? {};
  return { ...wear, [wallId]: { ...current, [holdId]: (current[holdId] ?? 0) + 1 } };
}

// 清刷：清零该点的累计次数（保留记录本身，只重置计数）。
export function brushHold(wear, wallId, holdId) {
  if (!wear[wallId]) return wear;
  return { ...wear, [wallId]: { ...wear[wallId], [holdId]: 0 } };
}
