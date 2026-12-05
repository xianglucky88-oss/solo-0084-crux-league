import { byId } from './dom.js';
import { notice, reportFailure } from './notice.js';
import { openMatch, play } from '../domain/match.js';
import { currentView } from '../domain/in-play.js';
import { replayFrame } from '../domain/replay-frame.js';
import { standings } from '../domain/ranking.js';
import { wallMap } from './wall-map.js';
import { showMoves } from './move-buttons.js';
import { showScores } from './score-table.js';
import { showAttempts } from './attempt-history.js';
import { attachRecordFiles } from './record-files.js';
import { bindReplay } from './replay-panel.js';
import { gripMeter } from './grip-meter.js';
import { showWearPanel } from './wear-panel.js';
import { bindTrialPlanner } from './trial-planner.js';
import { adoptPlan } from '../domain/planner.js';
import { fernScenario } from '../domain/scenarios/fern-trial.js';

function newMatch() {
  return openMatch({ wearConfig: fernScenario.wearConfig, policy: fernScenario.policy });
}

let match = newMatch();
const replayPanel = bindReplay(draw);
const planner = bindTrialPlanner(plan => reportFailure(() => {
  match = adoptPlan(match, plan, fernScenario);
  draw();
  notice('清刷安排已采纳，到达对应出场间隙时自动执行。');
}));
byId('planner-slot').append(planner.panel);
const move = target => act({ kind: 'move', target });
const brush = target => act({ kind: 'brush', target });

function draw() {
  const shown = replayPanel.visible(match);
  const view = currentView(shown);
  const attempt = shown.attempt;
  const watching = replayPanel.watching();
  byId('turn').textContent = view.caption;
  byId('brief').textContent = view.summary;
  gripMeter(attempt);
  byId('rest').disabled = watching || !view.recovery;
  byId('drop').disabled = watching || !attempt;
  wallMap(byId('wall'), view.wall, attempt, watching ? [] : view.choices, move);
  showMoves(byId('moves'), watching ? [] : view.choices ?? [], attempt?.stamina ?? 0, move);
  showWearPanel(byId('wear'), view, shown, watching, brush);
  showScores(byId('scores'), standings(shown.marks));
  showAttempts(byId('attempts'), shown.marks);
  planner.refresh(match.events.length === 0 && match.index === 0);
  replayPanel.refresh(match);
}

function act(action) {
  reportFailure(() => {
    match = play(match, action);
    draw();
    notice(action.kind === 'drop' ? '尝试已结算。' : action.kind === 'brush' ? `已清刷 ${action.target}，累计次数清零。` : '动作已记入比赛。');
  });
}

byId('rest').onclick = () => act({ kind: 'rest' });
byId('drop').onclick = () => act({ kind: 'drop' });
byId('reset').onclick = () => { match = newMatch(); replayPanel.close(); draw(); notice('新比赛已开始。'); };
attachRecordFiles(() => match, restored => { match = restored; replayPanel.close(); draw(); notice('比赛记录已恢复。'); });
draw();
