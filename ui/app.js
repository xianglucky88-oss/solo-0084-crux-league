import { byId } from './dom.js';
import { notice, reportFailure } from './notice.js';
import { openMatch, play } from '../domain/match.js';
import { currentView } from '../domain/in-play.js';
import { standings } from '../domain/ranking.js';
import { wallMap } from './wall-map.js';
import { showMoves } from './move-buttons.js';
import { showFootControls } from './foot-controls.js';
import { showScores } from './score-table.js';
import { showAttempts } from './attempt-history.js';
import { attachRecordFiles } from './record-files.js';
import { bindReplay } from './replay-panel.js';
import { gripMeter } from './grip-meter.js';
import { footView } from '../domain/footwork.js';
import { openPractice, practicePlay, practiceView } from '../domain/practice.js';

let mode = 'match';
let match = openMatch();
let practice = openPractice();
const replayPanel = bindReplay(draw);
const move = target => act({ kind: 'move', target });

function drawMatch() {
  const shown = replayPanel.visible(match);
  const view = currentView(shown);
  const attempt = shown.attempt;
  const watching = replayPanel.watching();
  byId('turn').textContent = view.caption;
  byId('brief').textContent = view.summary;
  gripMeter(attempt);
  byId('rest').disabled = watching || !view.recovery;
  byId('drop').disabled = watching || !attempt;
  byId('drop').hidden = false;
  const feet = footView(view.wall, attempt);
  const mapHandlers = {
    stanceFoot: watching ? null : feet.stanceFoot,
    footIds: watching ? new Set() : new Set(feet.footChoices.map(foot => foot.id)),
    onMove: move,
    onStepFoot: id => act({ kind: 'foot', target: id }),
    onLiftFoot: () => act({ kind: 'unfoot' }),
  };
  wallMap(byId('wall'), view.wall, attempt, watching ? [] : view.choices, mapHandlers);
  showMoves(byId('moves'), watching ? [] : view.choices ?? [], attempt?.stamina ?? 0, move);
  showFootControls(byId('foot-controls'), feet, act, watching);
  byId('stance-label').textContent = view.wall?.footwork
    ? (feet.stanceFoot ? `站姿：踩稳 ${feet.stanceFoot}` : '站姿：空脚')
    : '本岩壁未启用脚点，按原规则判断可达与耗力。';
}

function drawPractice() {
  const view = practiceView(practice);
  byId('turn').textContent = view.caption;
  byId('brief').textContent = view.summary;
  gripMeter(view.attempt);
  byId('rest').disabled = !view.recovery;
  byId('drop').disabled = true;
  byId('drop').hidden = true;
  const mapHandlers = {
    stanceFoot: view.stanceFoot,
    footIds: new Set(view.footChoices.map(foot => foot.id)),
    onMove: move,
    onStepFoot: id => act({ kind: 'foot', target: id }),
    onLiftFoot: () => act({ kind: 'unfoot' }),
  };
  wallMap(byId('wall'), view.wall, view.attempt, view.choices, mapHandlers);
  showMoves(byId('moves'), view.choices, view.attempt.stamina, move);
  showFootControls(byId('foot-controls'), view, act);
  byId('stance-label').textContent = `站姿：${view.stanceLabel}`;
}

function draw() {
  byId('mode-match').setAttribute('aria-pressed', String(mode === 'match'));
  byId('mode-practice').setAttribute('aria-pressed', String(mode === 'practice'));
  byId('practice-reset').hidden = mode !== 'practice';
  if (mode === 'practice') drawPractice();
  else drawMatch();
  showScores(byId('scores'), standings(match.marks));
  showAttempts(byId('attempts'), match.marks);
  replayPanel.refresh(match);
  if (mode === 'practice') byId('replay').disabled = true;
}

function actionMessage(action) {
  if (action.kind === 'drop') return '尝试已结算。';
  if (action.kind === 'rest') return '已在可恢复岩点休息，握力回升。';
  if (action.kind === 'foot') return '脚点已踩稳：仅助力方向的落点改变可达与耗力，不增减握力。';
  if (action.kind === 'unfoot') return '已抬离脚点，后续按空脚判断。';
  return mode === 'practice' ? '已抓到岩点，握力按落点提示扣除。' : '动作已记入比赛。';
}

function act(action) {
  reportFailure(() => {
    if (mode === 'practice') practice = practicePlay(practice, action);
    else match = play(match, action);
    draw();
    notice(actionMessage(action));
  });
}

function switchMode(next) {
  if (next === mode) return;
  mode = next;
  replayPanel.close();
  draw();
  notice(next === 'practice'
    ? '已进入脚点练习墙：当前手点 H0 (0,2)，先踩 F0 (-0.8,0.7)，再点右侧落点。'
    : '已回到比赛模式：三面岩壁未启用脚点，仍按原规则。');
}

byId('rest').onclick = () => act({ kind: 'rest' });
byId('drop').onclick = () => act({ kind: 'drop' });
byId('reset').onclick = () => {
  if (mode === 'practice') {
    practice = openPractice();
    draw();
    notice('练习墙已重置到 H0 空脚站姿。');
    return;
  }
  match = openMatch();
  replayPanel.close();
  draw();
  notice('新比赛已开始。');
};
byId('practice-reset').onclick = () => {
  practice = openPractice();
  draw();
  notice('练习墙已重置到 H0 空脚站姿。');
};
byId('mode-match').onclick = () => switchMode('match');
byId('mode-practice').onclick = () => switchMode('practice');
attachRecordFiles(
  () => (mode === 'practice' ? { kind: 'practice', session: practice } : { kind: 'match', match }),
  restored => {
    if (restored.kind === 'practice') {
      practice = restored.session;
      mode = 'practice';
      notice('练习记录已恢复：同一站姿与可执行动作已还原。');
    } else {
      match = restored.match;
      mode = 'match';
      notice('比赛记录已恢复。');
    }
    replayPanel.close();
    draw();
  },
);
draw();
