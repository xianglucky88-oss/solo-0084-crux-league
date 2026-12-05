import { capacity, moveCost } from './load.js';
import { startAttempt } from './attempt.js';
import { options, move } from './movement.js';
import { rest, restGain } from './recovery.js';
import { connections } from './route-map.js';
import { reachDistance, withinReach } from './reach.js';
import { effort } from './path-summary.js';
import { gripName } from './holds.js';

// 发布检查采用现行比赛规则的握力上限（十二格）作为“上限起攀握力”。
export const CEILING_GRIP = capacity;
export const REACH_LIMIT = 3.25;

function stateKey(attempt) {
  return `${attempt.at}|${attempt.stamina}|${attempt.rested.join('>')}|${attempt.state}`;
}

function toActions(node) {
  const actions = [];
  let cursor = node;
  while (cursor.parent) {
    actions.push(cursor.action);
    cursor = cursor.parent;
  }
  actions.reverse();
  return actions;
}

function pathFromActions(rootId, actions) {
  return [rootId, ...actions.filter(action => action.kind === 'move').map(action => action.target)];
}

/**
 * 在指定起攀握力 grip 下求一条能登顶的动作序列。
 * 状态转移直接复用实玩的 options/move/rest，保证检查与试攀同一套规则。
 * 返回 { grip, actions, path, endStamina } 或 null（该握力下无解）。
 */
export function solveRoute(wall, grip) {
  if (!Number.isInteger(grip) || grip < 0) throw new Error('起攀握力必须是非负整数。');
  const root = startAttempt(wall, 1, grip);
  if (!wall.holds.some(point => point.id === root.at)) throw new Error('练习墙缺少起点岩点。');
  const nodes = [{ attempt: root, parent: null, action: null }];
  const seen = new Set([stateKey(root)]);
  let head = 0;
  while (head < nodes.length) {
    const node = nodes[head++];
    const attempt = node.attempt;
    if (attempt.state === 'topped') {
      const actions = toActions(node);
      return { grip, actions, path: pathFromActions(root.at, actions), endStamina: attempt.stamina };
    }
    for (const choice of options(wall, attempt)) {
      if (choice.cost > attempt.stamina) continue;
      const next = move(wall, attempt, choice.id);
      const key = stateKey(next);
      if (seen.has(key)) continue;
      seen.add(key);
      nodes.push({ attempt: next, parent: node, action: { kind: 'move', target: choice.id } });
    }
    if (restGain(wall, attempt) > 0) {
      const next = rest(wall, attempt);
      const key = stateKey(next);
      if (!seen.has(key)) {
        seen.add(key);
        nodes.push({ attempt: next, parent: node, action: { kind: 'rest' } });
      }
    }
  }
  return null;
}

/** 用实玩引擎逐步重放动作序列；检查结论中的路线必须能这样走出来。 */
export function auditActions(wall, grip, actions) {
  let attempt = startAttempt(wall, 1, grip);
  const steps = [];
  for (const [index, action] of actions.entries()) {
    try {
      attempt = action.kind === 'rest' ? rest(wall, attempt) : move(wall, attempt, action.target);
      steps.push({ index, action, at: attempt.at, stamina: attempt.stamina, state: attempt.state });
    } catch (error) {
      return { ok: false, error: error.message, failedAt: attempt.at, stamina: attempt.stamina, steps };
    }
  }
  return { ok: true, topped: attempt.state === 'topped', at: attempt.at, stamina: attempt.stamina, steps };
}

/** 几何（向上且距离受限）可达集合，不考虑握力。 */
export function geometricReach(wall) {
  const start = wall.holds.find(point => point.role === 'start');
  const edges = connections(wall);
  const reached = new Set([start.id]);
  const queue = [start.id];
  while (queue.length) {
    const id = queue.shift();
    for (const edge of edges) {
      if (edge.from.id !== id || reached.has(edge.to.id)) continue;
      reached.add(edge.to.id);
      queue.push(edge.to.id);
    }
  }
  return reached;
}

/** 动作最少（跳数最少）的几何路线；用于核对“最少动作路线耗尽握力”。 */
export function shortestRouteToTop(wall) {
  const start = wall.holds.find(point => point.role === 'start');
  const tops = wall.holds.filter(point => point.role === 'top');
  if (!tops.length) throw new Error('练习墙缺少顶点。');
  const edges = connections(wall);
  const prev = new Map([[start.id, null]]);
  const queue = [start.id];
  let goal = null;
  while (queue.length && !goal) {
    const id = queue.shift();
    for (const edge of edges) {
      if (edge.from.id !== id || prev.has(edge.to.id)) continue;
      prev.set(edge.to.id, id);
      queue.push(edge.to.id);
      if (edge.to.role === 'top') { goal = edge.to.id; break; }
    }
  }
  if (!goal) return null;
  const path = [];
  for (let id = goal; id !== null; id = prev.get(id)) path.unshift(id);
  const moveActions = path.slice(1).map(target => ({ kind: 'move', target }));
  return { path, moves: path.length - 1, effort: effort(wall, path), actions: moveActions };
}

/**
 * 在上限握力 grip 下做完整状态搜索，给出：
 * - 实际能到达的岩点及在该点能保留的最高握力（含在该点休息后的状态）；
 * - 每个仍到不了的岩点的阻断分类：
 *   out-of-reach（够不到：没有合法向上够点边）或
 *   insufficient-grip（够得着但抓不住：边合法，所有到达该点的动作耗力都超过最佳剩余握力）。
 */
export function reachability(wall, grip) {
  const root = startAttempt(wall, 1, grip);
  const bestStamina = new Map([[root.at, grip]]);
  const nodes = [{ attempt: root }];
  const seen = new Set([stateKey(root)]);
  let head = 0;
  while (head < nodes.length) {
    const attempt = nodes[head++].attempt;
    const record = value => {
      const current = bestStamina.get(value.at);
      if (current === undefined || value.stamina > current) bestStamina.set(value.at, value.stamina);
    };
    for (const choice of options(wall, attempt)) {
      if (choice.cost > attempt.stamina) continue;
      const next = move(wall, attempt, choice.id);
      const key = stateKey(next);
      if (seen.has(key)) continue;
      seen.add(key);
      record(next);
      nodes.push({ attempt: next });
    }
    if (restGain(wall, attempt) > 0) {
      const next = rest(wall, attempt);
      const key = stateKey(next);
      if (seen.has(key)) continue;
      seen.add(key);
      record(next);
      nodes.push({ attempt: next });
    }
  }

  const byId = new Map(wall.holds.map(point => [point.id, point]));
  const geo = geometricReach(wall);
  const edges = connections(wall);
  const reachableIds = wall.holds.filter(point => bestStamina.has(point.id)).map(point => point.id);
  const highestReachable = wall.holds
    .filter(point => bestStamina.has(point.id))
    .map(point => ({ ...point, bestStamina: bestStamina.get(point.id) }))
    .sort((a, b) => b.y - a.y || a.x - b.x);

  const blockers = [];
  for (const target of wall.holds) {
    if (bestStamina.has(target.id)) continue;
    const incoming = edges.filter(edge => edge.to.id === target.id);
    if (geo.has(target.id)) {
      let best = null;
      for (const edge of incoming) {
        const cost = moveCost(wall, edge.from, edge.to);
        const available = bestStamina.get(edge.from.id) ?? -1;
        const candidate = { fromId: edge.from.id, fromY: edge.from.y, cost, bestStamina: available, margin: available - cost,
          distance: reachDistance(edge.from, edge.to) };
        if (!best || candidate.margin > best.margin) best = candidate;
      }
      blockers.push({ holdId: target.id, label: target.role === 'top' ? '顶点' : target.role === 'zone' ? '区点' : target.id,
        role: target.role, x: target.x, y: target.y, grip: target.grip, kind: 'insufficient-grip',
        message: best
          ? `够得着但抓不住：从 ${best.fromId} 到 ${target.id} 需 ${best.cost} 握力，到达 ${best.fromId} 时最多剩 ${best.bestStamina}（差 ${Math.max(0, -best.margin)}）。`
          : `够得着但抓不住：通往 ${target.id} 的动作耗力不足。`,
        ...(best ?? {}) });
    } else {
      let anchor = null;
      for (const candidate of wall.holds) {
        if (!geo.has(candidate.id) || candidate.y >= target.y) continue;
        const distance = reachDistance(candidate, target);
        if (!anchor || distance < anchor.distance) anchor = { id: candidate.id, x: candidate.x, y: candidate.y, distance };
      }
      blockers.push({ holdId: target.id, label: target.role === 'top' ? '顶点' : target.role === 'zone' ? '区点' : target.id,
        role: target.role, x: target.x, y: target.y, grip: target.grip, kind: 'out-of-reach', reachLimit: REACH_LIMIT,
        fromId: anchor?.id ?? null, distance: anchor?.distance ?? null,
        message: anchor
          ? `够不到：${anchor.id} 到 ${target.id} 的距离 ${anchor.distance.toFixed(2)} 超过可触上限 ${REACH_LIMIT}（且必须向上）。`
          : `够不到：没有任何已可达的下方岩点能向上够到 ${target.id}。` });
    }
  }

  return {
    grip, geoReachable: [...geo], reachableIds,
    bestStamina: Object.fromEntries(bestStamina),
    highestReachable, blockers,
    topReached: wall.holds.some(point => point.role === 'top' && bestStamina.has(point.id)),
  };
}

/**
 * 发布检查总入口。
 * 依次尝试起攀握力 1..ceiling，第一个可登顶的数值即最低起攀握力；
 * 无论是否通过都返回上限握力下的可达性诊断，编辑稿由调用方保留。
 */
export function analyze(wall, options = {}) {
  const ceiling = Number.isInteger(options.ceiling) ? options.ceiling : CEILING_GRIP;
  if (ceiling < 1 || ceiling > 60) throw new Error('上限握力不在允许范围内。');
  let minGrip = null;
  let solution = null;
  for (let grip = 1; grip <= ceiling; grip += 1) {
    const found = solveRoute(wall, grip);
    if (found) { minGrip = grip; solution = found; break; }
  }
  const diagnostics = reachability(wall, ceiling);
  const shortest = shortestRouteToTop(wall);
  const audit = solution ? auditActions(wall, minGrip, solution.actions) : null;
  const shortestAudit = shortest ? auditActions(wall, ceiling, shortest.actions) : null;
  return {
    wallId: wall.id,
    wallName: wall.name,
    overhang: wall.overhang,
    grade: wall.grade,
    ceiling,
    minGrip,
    publishable: minGrip !== null,
    route: solution ? { path: solution.path, actions: solution.actions, endStamina: solution.endStamina } : null,
    audit,
    shortest,
    shortestAudit,
    diagnostics,
  };
}

/** 发布检查总入口的语义化别名。 */
export const checkPublish = analyze;

/** 只取最低起攀握力：可登顶返回整数（1..ceiling），否则返回 null。 */
export function minimumStartingGrip(wall, options = {}) {
  return analyze(wall, options).minGrip;
}

/** 供 UI/演示复用：把动作序列渲染成人类可读的步骤说明。 */
export function describeActions(wall, actions) {
  const nameOf = id => gripName[wall.holds.find(point => point.id === id)?.grip] ?? '';
  return actions.map((action, index) => {
    if (action.kind === 'rest') return { index: index + 1, text: `在当前岩点休息一次（恢复 ${3 - wall.overhang} 格以内）` };
    return { index: index + 1, text: `移动到 ${action.target}（${nameOf(action.target)}）` };
  });
}

export { withinReach };
