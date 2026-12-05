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
import { serialize } from '../domain/record.js';
import { viewSession, startViewApp } from './view-app.js';

let match = openMatch();
const replayPanel = bindReplay(drawClassic);
const view = viewSession();
let mode = 'classic';
const move = target => act({ kind: 'move', target });

function drawClassic() {
  const shown = replayPanel.visible(match);
  const screen = currentView(shown);
  const attempt = shown.attempt;
  const watching = replayPanel.watching();
  byId('turn').textContent = screen.caption;
  byId('brief').textContent = screen.summary;
  gripMeter(attempt);
  byId('rest').disabled = watching || !screen.recovery;
  byId('drop').disabled = watching || !attempt;
  wallMap(byId('wall'), screen.wall, attempt, watching ? [] : screen.choices, move);
  showMoves(byId('moves'), watching ? [] : screen.choices ?? [], attempt?.stamina ?? 0, move);
  showScores(byId('scores'), standings(shown.marks));
  showAttempts(byId('attempts'), shown.marks);
  replayPanel.refresh(match);
}

function act(action) {
  reportFailure(() => {
    match = play(match, action);
    drawClassic();
    notice(action.kind === 'drop' ? '尝试已结算。' : '动作已记入比赛。');
  });
}

byId('rest').onclick = () => act({ kind: 'rest' });
byId('drop').onclick = () => act({ kind: 'drop' });
byId('reset').onclick = () => {
  if (mode === 'view') view.reset();
  else { match = openMatch(); replayPanel.close(); drawClassic(); notice('新比赛已开始。'); }
};

attachRecordFiles({
  save: () => (mode === 'view' ? view.save() : serialize(match)),
  restore: text => view.restore(text),
  restoreClassic: restored => {
    switchMode('classic');
    match = restored;
    replayPanel.close();
    drawClassic();
    notice('比赛记录已恢复。');
  },
  get filename() { return mode === 'view' ? 'crux-view-match.json' : 'crux-match.json'; },
});

function switchMode(next) {
  mode = next;
  byId('classic-stage').hidden = next !== 'classic';
  byId('view-stage').hidden = next !== 'view';
  byId('mode-classic').setAttribute('aria-current', String(next === 'classic'));
  byId('mode-view').setAttribute('aria-current', String(next === 'view'));
  if (next === 'view') startViewApp();
  else drawClassic();
}

byId('mode-classic').onclick = () => switchMode('classic');
byId('mode-view').onclick = () => switchMode('view');

drawClassic();
