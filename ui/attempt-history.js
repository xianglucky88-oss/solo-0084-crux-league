import { node } from './dom.js';
import { attemptRows } from '../domain/tally.js';

export function showAttempts(panel, marks, wallSet) {
  panel.replaceChildren(...attemptRows(marks, wallSet).reverse().map(row => node('li',
    `${row.athleteName} · ${row.wallName} · 第 ${row.number} 次 · ${row.result} · 总耗 ${row.effort}`
    + (row.moves?.length ? ` · ${row.moves.map(move => describe(move)).join('，')}` : ''))));
}

function describe(move) {
  if (move.kind === 'move') return `第 ${move.beat} 拍时刻 ${move.tick} 抓 ${move.target}（${move.cost}）`;
  if (move.kind === 'rest') return `第 ${move.beat} 拍休息（+${move.gain}）`;
  return `第 ${move.beat} 拍原地等`;
}
