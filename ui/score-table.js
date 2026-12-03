import { node } from './dom.js';

export function showScores(body, results) {
  body.replaceChildren(...results.map(row => {
    const tr = node('tr', '');
    for (const cell of [row.rank, row.name, row.top, row.zone, row.topAttempts, row.zoneAttempts]) tr.append(node('td', cell));
    return tr;
  }));
}
