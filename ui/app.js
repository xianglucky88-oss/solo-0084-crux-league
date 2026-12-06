import { byId } from './dom.js';
import { notice, reportFailure } from './notice.js';
import { openMatch, play } from '../domain/match.js';
import { currentView } from '../domain/in-play.js';
import { standings } from '../domain/ranking.js';
import { wallMap } from './wall-map.js';
import { showMoves } from './move-buttons.js';
import { showScores } from './score-table.js';
import { showAttempts } from './attempt-history.js';
import { attachRecordFiles } from './record-files.js';
import { bindReplay } from './replay-panel.js';
import { gripMeter } from './grip-meter.js';

let match = openMatch();
const replayPanel = bindReplay(draw);
const move = target => act({ kind: 'move', target });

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
  byId('wait').hidden = !view.allowWait;
  byId('wait').disabled = watching || !view.allowWait;
  wallMap(byId('wall'), view.wall, attempt, watching ? [] : view.choices, move);
  showMoves(byId('moves'), watching ? [] : view.choices ?? [], attempt?.stamina ?? 0, move);
  showScores(byId('scores'), standings(shown.marks, shown.walls));
  showAttempts(byId('attempts'), shown.marks, shown.walls);
  replayPanel.refresh(match);
}

function act(action) {
  reportFailure(() => {
    match = play(match, action);
    draw();
    notice(action.kind === 'drop' ? '尝试已结算。' : '动作已记入比赛。');
  });
}

byId('rest').onclick = () => act({ kind: 'rest' });
byId('wait').onclick = () => act({ kind: 'wait' });
byId('drop').onclick = () => act({ kind: 'drop' });
byId('reset').onclick = () => { match = openMatch(); replayPanel.close(); draw(); notice('新比赛已开始。'); };
attachRecordFiles(() => match, restored => { match = restored; replayPanel.close(); draw(); notice('比赛记录已恢复。'); });
draw();
