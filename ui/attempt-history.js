import { node } from './dom.js';
import { attemptRows } from '../domain/tally.js';

export function showAttempts(panel, marks) {
  panel.replaceChildren(...attemptRows(marks).reverse().map(row => node('li',
    `${row.athleteName} · ${row.wallName} · 第 ${row.number} 次 · ${row.result} · 总耗 ${row.effort}`)));
}
