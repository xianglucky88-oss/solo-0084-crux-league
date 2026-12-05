import { startAttempt } from './attempt.js';
import { move, options } from './movement.js';
import { rest, restGain } from './recovery.js';
import { gripName } from './holds.js';
import { activeFoot, footChoices, stepFoot, liftFoot } from './footwork.js';
import { practiceWall } from './practice-wall.js';

// 练习会话不进入双人赛程、不产生区点/登顶成绩；动作以事件流保存，可完整重放。
export function openPractice(wall = practiceWall) {
  return { wall, attempt: startAttempt(wall, 1), events: [] };
}

function eventOf(action) {
  if (action.kind === 'move' || action.kind === 'foot') return { kind: action.kind, target: action.target };
  return { kind: action.kind };
}

export function practicePlay(session, action) {
  if (!session || !session.wall || !session.attempt) throw new Error('练习会话无效。');
  let attempt;
  if (action.kind === 'move') attempt = move(session.wall, session.attempt, action.target);
  else if (action.kind === 'foot') attempt = stepFoot(session.wall, session.attempt, action.target);
  else if (action.kind === 'unfoot') attempt = liftFoot(session.attempt);
  else if (action.kind === 'rest') attempt = rest(session.wall, session.attempt);
  else throw new Error('未知练习动作。');
  return { ...session, attempt, events: [...session.events, eventOf(action)] };
}

export function practiceView(session) {
  const { wall, attempt } = session;
  const choices = options(wall, attempt).map(point => ({ ...point, label: gripName[point.grip] }));
  const feet = footChoices(wall, attempt);
  const stanceFoot = activeFoot(wall, attempt)?.id ?? null;
  const active = wall.holds.find(point => point.id === stanceFoot);
  return {
    wall, attempt, choices, footChoices: feet, stanceFoot,
    stanceLabel: stanceFoot ? `踩稳 ${stanceFoot} · ${active?.assist?.label ?? '单侧'}借力` : '空脚 · 无脚点借力',
    recovery: restGain(wall, attempt),
    caption: `练习墙 · ${wall.name}`,
    summary: '在 H0 (0,2) 同一个手握点上换站姿：踩稳 F0 (-0.8,0.7) 后只帮助右侧落点；抓到 R2 后原脚点失效。',
  };
}
