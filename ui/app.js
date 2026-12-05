import { byId } from './dom.js';
import { notice, reportFailure } from './notice.js';
import { play as playSingleHand } from '../domain/match.js';
import { openMatchV2, playV2 } from '../domain/two-hand-match.js';
import { currentView } from '../domain/in-play.js';
import { currentViewV2 } from '../domain/two-hand-view.js';
import { standings } from '../domain/ranking.js';
import { turn } from '../domain/turns.js';
import { wallMap } from './wall-map.js';
import { showMoves } from './move-buttons.js';
import { showScores } from './score-table.js';
import { showAttempts } from './attempt-history.js';
import { attachRecordFiles } from './record-files.js';
import { bindReplay } from './replay-panel.js';
import { gripMeter } from './grip-meter.js';
import { bindHandPicker, refreshHandPicker } from './hand-picker.js';
import { clearPlanOutput, renderPlanOutput } from './plan-panel.js';
import { planDualTop, planDualTopWithRests } from '../domain/planner.js';
import { handName } from '../domain/hands.js';

let match = openMatchV2();
const replayPanel = bindReplay(draw);
let selectedHand = 'L';

const planPanel = byId('plan-output');
function clearPlan() { clearPlanOutput(planPanel); }

bindHandPicker(hand => {
  selectedHand = hand;
  clearPlan();
  draw();
});

function draw() {
  const shown = replayPanel.visible(match);
  const watching = replayPanel.watching();
  if (watching) clearPlan();
  const twoHand = shown?.rules === 'two-hand';
  const view = twoHand ? currentViewV2(shown, selectedHand) : currentView(shown);
  const attempt = shown.attempt;

  byId('turn').textContent = view.caption;
  byId('brief').textContent = view.summary;
  gripMeter(attempt);

  const banner = byId('mode-banner');
  if (twoHand) {
    banner.hidden = false;
    banner.textContent = watching
      ? '逐步复盘 · 双手规则记录：画面停在该动作之后的状态。'
      : '双手控制规则：每次移动先选左手或右手，可达性从该手当前握住的点计算；顶点必须双手并握才交分换人。';
  } else if (shown) {
    banner.hidden = false;
    banner.textContent = '已载入旧版单手赛况：按它当时的规则读回（单手触顶即交分），可继续按旧操作推进。';
  } else {
    banner.hidden = true;
  }

  refreshHandPicker({ hand: selectedHand, attempt: twoHand ? attempt : null, disabled: watching || !twoHand || !attempt });

  byId('rest').disabled = watching || !view.recovery;
  byId('drop').disabled = watching || !attempt;
  byId('plan').disabled = watching || match.rules !== 'two-hand' || match.state !== 'ongoing' || !match.attempt;

  const choices = watching ? [] : (view.choices ?? []);
  if (twoHand) {
    wallMap(byId('wall'), view.wall, attempt, choices, target => moveSelected(target));
    showMoves(byId('moves'), choices, attempt?.stamina ?? 0, target => moveSelected(target), handName[selectedHand]);
  } else {
    wallMap(byId('wall'), view.wall, attempt, choices, target => moveLegacy(target));
    showMoves(byId('moves'), choices, attempt?.stamina ?? 0, target => moveLegacy(target));
  }

  showScores(byId('scores'), standings(shown.marks ?? []));
  showAttempts(byId('attempts'), shown.marks ?? []);
  replayPanel.refresh(match);
}

function act(action) {
  reportFailure(() => {
    if (match.rules === 'two-hand') match = playV2(match, action);
    else match = playSingleHand(match, action);
    clearPlan();
    draw();
    notice(action.kind === 'drop' ? '尝试已结算。' : '动作已记入比赛。');
  });
}

function moveSelected(target) { act({ kind: 'move', hand: selectedHand, target }); }
function moveLegacy(target) { act({ kind: 'move', target }); }

byId('rest').onclick = () => {
  act(match.rules === 'two-hand' ? { kind: 'rest', hand: selectedHand } : { kind: 'rest' });
};
byId('drop').onclick = () => act({ kind: 'drop' });
byId('reset').onclick = () => {
  match = openMatchV2();
  selectedHand = 'L';
  replayPanel.close();
  clearPlan();
  draw();
  notice('新的双手比赛已开始。');
};
byId('plan').onclick = () => {
  reportFailure(() => {
    if (match.rules !== 'two-hand' || !match.attempt) {
      notice('只有双手规则的未结束尝试可以求解。', true);
      return;
    }
    const wall = turn(match.index)?.wall;
    if (!wall) { notice('比赛已经结束。', true); return; }
    const pure = planDualTop(wall, match.attempt);
    if (pure) {
      renderPlanOutput(planPanel, { pure });
      notice(`最少 ${pure.moves} 个有效动作可并握登顶。`);
    } else {
      const rested = planDualTopWithRests(wall, match.attempt);
      renderPlanOutput(planPanel, { rested });
      notice(rested ? '纯握力预算下走不通，已给出含休息的走法。' : '当前状态无法完成并握登顶。', !rested);
    }
  });
};
attachRecordFiles(() => match, restored => {
  match = restored;
  selectedHand = 'L';
  replayPanel.close();
  clearPlan();
  draw();
  notice(match.rules === 'two-hand' ? '双手比赛记录已恢复，可从当前时刻继续。' : '旧版单手记录已按当时规则恢复。');
});
draw();
