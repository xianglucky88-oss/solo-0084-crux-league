import { byId } from './dom.js';
import { replayFrame } from '../domain/replay-frame.js';

export function bindReplay(draw) {
  let frame = null;
  const slider = byId('replay-step');
  byId('replay').onclick = () => {
    frame = frame === null ? 0 : null;
    draw();
  };
  slider.oninput = () => { frame = slider.valueAsNumber; draw(); };
  return {
    visible: match => frame === null ? match : replayFrame(match,frame),
    watching: () => frame !== null,
    close: () => { frame = null; },
    refresh(match) {
      byId('replay').disabled = frame === null && !match.events.length;
      byId('replay').textContent = frame === null ? '开启复盘' : '回到比赛';
      byId('replay-controls').hidden = frame === null;
      if (frame === null) return;
      slider.max = match.events.length;
      slider.value = frame;
      byId('replay-count').textContent = `${frame}/${match.events.length}`;
    },
  };
}
