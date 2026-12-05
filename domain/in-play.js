import { turn, competitors, scheduleLength } from './turns.js';
import { gripName } from './holds.js';
import { options } from './movement.js';
import { restGain } from './recovery.js';
import { wallWear, wearRule } from './wear.js';
import { windowAt, brushesUsed } from './brush-policy.js';

export function currentView(match) {
  const current = turn(match.index);
  if (!current) return { caption: '比赛结束', summary: '可下载整场记录，或重新开赛。' };
  const { wall, athlete, number } = current;
  const choices = options(wall, match.attempt, match.wearConfig, match.wear)
    .map(point => ({ ...point, label: gripName[point.grip] }));
  const counts = wallWear(match.wear, wall.id);
  const wearRows = wall.holds
    .filter(point => wearRule(match.wearConfig, wall.id, point.id))
    .map(point => {
      const rule = wearRule(match.wearConfig, wall.id, point.id);
      const count = counts[point.id] ?? 0;
      return { id: point.id, name: gripName[point.grip], count, threshold: rule.threshold, extra: rule.extra,
        slipping: count >= rule.threshold };
    });
  const window = windowAt(match.policy, match.index);
  const fresh = !match.events.some(event => event.gap === match.index);
  const brushing = match.policy ? {
    gap: match.index,
    allow: window ? [...window.allow] : [],
    fresh,
    used: brushesUsed(match.events),
    totalLimit: match.policy.totalLimit,
  } : null;
  return { wall, caption: `${competitors[athlete]} · ${wall.name}`, choices, recovery: restGain(wall, match.attempt),
    wearRows, brushing,
    summary: `全场第 ${match.index + 1}/${scheduleLength} 次出场，本站第 ${number} 次尝试` };
}
