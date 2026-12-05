import { replay } from './replay.js';

export function replayFrame(match, count) {
  if (!Number.isInteger(count) || count < 0 || count > match.events.length) throw new Error('复盘位置不在动作记录内。');
  return replay(match.events.slice(0, count), {
    wearConfig: match.wearConfig,
    policy: match.policy,
    adoptedPlan: match.adoptedPlan,
    legacy: match.legacy,
  });
}
