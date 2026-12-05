import { byId } from './dom.js';
import { notice, reportFailure } from './notice.js';
import {
  openViewMatch, currentViewWall, beginPlanning, editPlan, lockPlan,
  resumeHandoff, beginSecondPlanning, viewReplayFrame, advanceWall,
} from '../domain/view-match.js';
import { planMove, planRest, planUndo, planDrop } from '../domain/view-plan.js';
import { routeLines } from '../domain/route-lines.js';
import { competitors } from '../domain/turns.js';
import { wallMap } from './wall-map.js';
import { showPlanMoves, showPlanActions } from './plan-buttons.js';
import { showViewScores, showViewRounds, showViewReplay } from './view-results.js';
import { serializeView, restoreView } from '../domain/view-record.js';

let state = openViewMatch();
let replay = null;

export function viewSession() {
  return {
    save: () => serializeView(state),
    restore(text) { state = restoreView(text); replay = null; draw(); notice('观线赛记录已恢复。'); },
    reset() { state = openViewMatch(); replay = null; draw(); notice('新的观线赛已开始。'); },
    filename: 'crux-view-match.json',
  };
}

function caption() {
  const wall = currentViewWall(state);
  const name = competitors[state.activeAthlete ?? 0];
  if (state.phase === 'view') return `${wall.name} · ${name} 观线`;
  if (state.phase === 'plan') return `${wall.name} · ${name} 填报走法`;
  if (state.phase === 'handoff') return `${wall.name} · 交接暂停：${competitors[0]} 已锁定离场`;
  if (state.phase === 'finished') return '观线赛结束';
  return wall.name;
}

function draw() {
  byId('view-stage').hidden = false;
  byId('view-caption').textContent = caption();
  const wall = currentViewWall(state);
  const panel = byId('view-wall');

  if (state.phase === 'view') {
    // 观线阶段展示本场允许走的标线。
    wallMap(panel, wall, null, [], null, { lines: routeLines(wall) });
    byId('view-lines-note').textContent = `本场标线共 ${routeLines(wall).length} 条，请记住允许走的连线。`;
    byId('view-view-controls').hidden = false;
    byId('view-plan-controls').hidden = true;
    byId('view-handoff-controls').hidden = true;
    byId('view-plan-editor').hidden = true;
    byId('view-begin-plan').textContent = state.activeAthlete === 1 ? '收起标线，第二人填报' : '收起标线，开始填报';
  } else if (state.phase === 'plan') {
    // 收起标线：只留带编号岩点，无连线、无可达提示、无消耗、无试走。
    const plan = state.plans[state.activeAthlete];
    wallMap(panel, wall, null, [], id => applyEdit(planState => planMove(planState, wall, id)),
      { numberedOnly: true, pickable: wall.holds.map(point => point.id).filter(id => id !== plan.at), at: plan.at });
    showPlanMoves(byId('view-moves'), wall, plan, id => applyEdit(planState => planMove(planState, wall, id)));
    showPlanActions(byId('view-plan-list'), plan);
    byId('view-lines-note').textContent = '标线已收起，仅显示带编号岩点；系统不提供可达提示、握力消耗或试走。';
    byId('view-view-controls').hidden = true;
    byId('view-plan-controls').hidden = false;
    byId('view-handoff-controls').hidden = true;
    byId('view-plan-editor').hidden = false;
  } else if (state.phase === 'handoff') {
    // 第一人离场：墙图不显示其走法，只保留编号岩点，等待裁判保存/恢复。
    wallMap(panel, wall, null, [], null, { numberedOnly: true });
    byId('view-lines-note').textContent = '第一人已交卷离场。成绩、复盘与下载均不透露其走法、失败原因或比分。';
    byId('view-view-controls').hidden = true;
    byId('view-plan-controls').hidden = true;
    byId('view-handoff-controls').hidden = false;
    byId('view-plan-editor').hidden = true;
  } else if (state.phase === 'review') {
    // 两人都已锁定：重新打开公开记录，展示本场标线与两份成绩。
    wallMap(panel, wall, null, [], null, { lines: routeLines(wall) });
    byId('view-lines-note').textContent = '两份走法均已锁定，公开记录重新打开，可逐步核对动作、剩余握力及终止原因。';
    byId('view-view-controls').hidden = true;
    byId('view-plan-controls').hidden = true;
    byId('view-handoff-controls').hidden = true;
    byId('view-plan-editor').hidden = true;
    byId('view-review-controls').hidden = false;
    byId('view-advance').textContent = state.wallIndex === 2 ? '结束观线赛' : '进入下一壁';
  } else {
    byId('view-view-controls').hidden = true;
    byId('view-plan-controls').hidden = true;
    byId('view-handoff-controls').hidden = true;
    byId('view-plan-editor').hidden = true;
    byId('view-review-controls').hidden = true;
    if (state.phase === 'finished') {
      wallMap(panel, wall, null, [], null, { lines: routeLines(wall) });
      byId('view-lines-note').textContent = '全部岩壁结束，公开记录可逐场逐步核对。';
    }
  }
  if (state.phase !== 'review') byId('view-review-controls').hidden = true;

  // 公开区：两人都锁定后才出现内容；交接阶段保持空白，不泄露第一人信息。
  const publicOpen = state.phase === 'finished' || state.wallRounds.length > 0;
  byId('view-public').hidden = !publicOpen;
  if (publicOpen) {
    showViewScores(state.marks);
    showViewRounds(byId('view-rounds'), state.wallRounds, openReplay);
  }
  if (replay) renderReplay();
}

function applyEdit(updater) {
  reportFailure(() => {
    state = editPlan(state, state.activeAthlete, updater);
    draw();
  });
}

function openReplay(roundIndex) {
  replay = { roundIndex, step: 0 };
  renderReplay();
}

function renderReplay() {
  const frame = viewReplayFrame(state, replay.roundIndex, replay.step);
  showViewReplay(byId('view-replay'), frame, replay.step, () => { replay = null; });
  const slider = byId('view-replay-step');
  slider.max = frame.maxSteps;
  slider.value = replay.step;
  byId('view-replay-count').textContent = `${replay.step}/${frame.maxSteps}`;
  // 复盘墙图重画本场标线，并在图上标出当前帧两人的位置。
  const shown = frame.frame;
  wallMap(byId('view-replay-wall'), frame.wall, null, [], null,
    { lines: routeLines(frame.wall), at: shown.find(Boolean)?.at });
}

byId('view-begin-plan').onclick = () => reportFailure(() => {
  state = state.activeAthlete === 1 ? beginSecondPlanning(state) : beginPlanning(state);
  draw();
  notice('标线已收起，请排好抓点与休息动作后锁定。');
});
byId('view-add-rest').onclick = () => applyEdit(planState => planRest(planState));
byId('view-add-drop').onclick = () => applyEdit(planState => planDrop(planState));
byId('view-undo').onclick = () => applyEdit((planState, wall) => planUndo(planState, wall));
byId('view-lock').onclick = () => reportFailure(() => {
  state = lockPlan(state, state.activeAthlete);
  draw();
  notice(state.phase === 'handoff' ? '走法已锁定，第一人可以离场。' : '两份走法均已锁定，本场成绩公开。');
});
byId('view-resume').onclick = () => reportFailure(() => {
  state = resumeHandoff(state);
  draw();
  notice('已恢复主持：第一份走法仍锁定，第二人开始观线。');
});
byId('view-advance').onclick = () => reportFailure(() => {
  state = advanceWall(state);
  replay = null;
  draw();
  notice(state.phase === 'finished' ? '观线赛结束。' : '进入下一壁观线。');
});
byId('view-replay-step').oninput = event => {
  if (!replay) return;
  replay.step = event.target.valueAsNumber;
  renderReplay();
};

export function startViewApp() { draw(); }
