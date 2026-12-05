import { walls } from './walls.js';
import { competitors } from './turns.js';
import { emptyPlan } from './view-plan.js';
import { judgePlan } from './view-judge.js';
import { recordMark } from './marks.js';

// 每面墙两名选手依次各看一次同一份标线，各自离线排好走法后锁定。
// phase:
//   view     正在观线（可反复查看本场标线）
//   plan     收起标线填报（无可达提示、消耗与试走）
//   handoff  第一人已锁定离场，比赛暂停；第二人锁定前不公开第一人信息
//   review   两人都已锁定，逐步复盘与成绩公开
//   finished 三面墙全部完成
export function openViewMatch() {
  const wall = walls[0];
  return {
    mode: 'view',
    wallIndex: 0,
    phase: 'view',
    activeAthlete: 0,
    plans: [null, null],
    results: [null, null],
    marks: [],
    wallRounds: [],
  };
}

export function currentViewWall(state) {
  return walls[state.wallIndex] ?? null;
}

export function beginPlanning(state) {
  if (state.phase !== 'view') throw new Error('当前阶段不能收起标线。');
  return { ...state, phase: 'plan', plans: withPlan(state, state.activeAthlete, emptyPlan(currentViewWall(state))) };
}

function withPlan(state, athlete, plan) {
  const plans = [...state.plans];
  plans[athlete] = plan;
  return plans;
}

export function editPlan(state, athlete, updater) {
  if (state.phase !== 'plan' || state.activeAthlete !== athlete) throw new Error('当前不是该选手的填报阶段。');
  const plan = state.plans[athlete];
  return { ...state, plans: withPlan(state, athlete, updater(plan, currentViewWall(state))) };
}

export function lockPlan(state, athlete) {
  if (state.phase !== 'plan' || state.activeAthlete !== athlete) throw new Error('当前没有等待锁定的走法。');
  const plan = state.plans[athlete];
  if (!plan) throw new Error('走法尚未填报。');
  // 锁定即冻结：之后不能改走法，也不能补看标线。
  const judged = judgePlan(currentViewWall(state), plan);
  const results = [...state.results];
  results[athlete] = { plan, ...judged, locked: true };
  if (athlete === 0) {
    // 第一人交完离场，比赛暂停保存；公开成绩、复盘与下载都不透露其走法。
    return { ...state, phase: 'handoff', activeAthlete: 1, plans: [state.plans[0], null], results };
  }
  return publishRound({ ...state, results });
}

function publishRound(state) {
  const wall = currentViewWall(state);
  const roundMarks = competitors.map((_, athlete) => {
    const result = state.results[athlete];
    const attempt = { ...result.attempt, number: 1 };
    return recordMark({ wall, athlete, number: 1 }, attempt);
  });
  const wallRounds = [...state.wallRounds, {
    wall: wall.id,
    wallName: wall.name,
    plans: state.results.map(result => ({ actions: result.plan.actions.map(action => ({ ...action })) })),
    results: state.results.map(result => ({
      endReason: result.endReason,
      stoppedAt: result.stoppedAt,
      remaining: result.remaining,
      steps: result.steps.map(step => ({ ...step, path: [...step.path], rested: [...step.rested] })),
      top: result.attempt.state === 'topped',
      zone: result.attempt.zone,
      path: [...result.attempt.path],
      state: result.attempt.state,
    })),
  }];
  const marks = [...state.marks, ...roundMarks];
  // 两人都锁定：同一面墙的两份成绩一并公开，停在 review 供逐步核对后再进入下一壁。
  return { ...state, phase: 'review', activeAthlete: null,
    plans: [null, null], results: [null, null], marks, wallRounds };
}

// 裁判确认公开核对完成，进入下一面墙的观线；三面墙全部完成则终场。
export function advanceWall(state) {
  if (state.phase !== 'review') throw new Error('只有公开核对阶段可以进入下一壁。');
  const nextIndex = state.wallIndex + 1;
  if (nextIndex >= walls.length) {
    return { ...state, phase: 'finished', wallIndex: state.wallIndex, activeAthlete: null };
  }
  return { ...state, wallIndex: nextIndex, phase: 'view', activeAthlete: 0 };
}

// 裁判在交接中恢复主持：第一份走法仍保持锁定，不要求第一人回来重交，
// 第二人也不会提前看见第一人的任何信息。
export function resumeHandoff(state) {
  if (state.phase !== 'handoff') throw new Error('当前没有暂停中的交接。');
  const wall = currentViewWall(state);
  return { ...state, phase: 'view', activeAthlete: 1, plans: [state.plans[0], emptyPlan(wall)] };
}

export function beginSecondPlanning(state) {
  if (state.phase !== 'view' || state.activeAthlete !== 1) throw new Error('第二人尚未进入观线阶段。');
  return { ...state, phase: 'plan', plans: withPlan(state, 1, emptyPlan(currentViewWall(state))) };
}

// 公开记录打开后，可逐步核对已经发生的动作、剩余握力及终止原因。
export function viewReplayFrame(state, roundIndex, stepIndex) {
  if (state.phase !== 'review' && state.phase !== 'finished') throw new Error('复盘只在两人锁定并公开后开放。');
  const round = state.wallRounds[roundIndex];
  if (!round) throw new Error('复盘轮次不存在。');
  const wall = walls.find(item => item.id === round.wall);
  const series = round.results.map(result => result.steps.map((step, index) => ({
    ...step, path: [...step.path], rested: [...step.rested],
    index: index + 1,
    endReason: index === result.steps.length - 1 ? result.endReason : null,
  })));
  const maxSteps = Math.max(...series.map(frames => frames.length));
  if (!Number.isInteger(stepIndex) || stepIndex < 0 || stepIndex > maxSteps) {
    throw new Error('复盘位置不在动作记录内。');
  }
  const frame = series.map(frames => (stepIndex === 0 ? null : frames[Math.min(stepIndex, frames.length) - 1]));
  return { wall, round, series, frame, stepIndex, maxSteps };
}
