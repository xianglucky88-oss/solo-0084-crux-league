import { node } from './dom.js';

function statusLine(brushing) {
  if (!brushing) return '本场未启用清刷。';
  const quota = `全场清刷 ${brushing.used}/${brushing.totalLimit}`;
  if (!brushing.allow.length) return `${quota}；当前间隙（第 ${brushing.gap + 1} 次出场前）没有可刷岩点。`;
  const timing = brushing.fresh ? '间隙进行中，可清刷' : '本出场已开始，本间隙不能再刷';
  return `${quota}；当前间隙允许刷：${brushing.allow.join('、')}；${timing}。`;
}

export function showWearPanel(panel, view, match, watching, onBrush) {
  panel.replaceChildren();
  const brushing = view.brushing;
  panel.append(node('p', statusLine(brushing)));

  if (view.wearRows?.length) {
    const list = node('ul', '');
    for (const row of view.wearRows) {
      const text = `${row.id} ${row.name} · 已抓 ${row.count} 次 · 门槛 ${row.threshold} · 额外 ${row.extra} 握力${row.slipping ? ' · 已变滑' : ''}`;
      const line = node('li', text);
      const allowed = brushing?.fresh && brushing.allow.includes(row.id) && brushing.used < brushing.totalLimit;
      if (allowed) {
        const button = node('button', `清刷 ${row.id}`, { type: 'button', disabled: watching });
        button.onclick = () => onBrush(row.id);
        line.append(button);
      }
      list.append(line);
    }
    panel.append(list);
  }

  if (match.adoptedPlan?.length) {
    panel.append(node('h3', '已采纳的清刷安排'));
    const planned = node('ul', '');
    for (const item of match.adoptedPlan) {
      const done = match.events.some(event => event.kind === 'brush' && event.gap === item.gap && event.target === item.target);
      planned.append(node('li', `第 ${item.gap + 1} 次出场前刷 ${item.target} · ${done ? '已执行' : item.gap === match.index ? '进入间隙时执行' : '待执行'}`));
    }
    panel.append(planned);
  }

  const brushEvents = match.events.filter(event => event.kind === 'brush');
  if (brushEvents.length) {
    panel.append(node('h3', '清刷记录'));
    const log = node('ol', '');
    for (const event of brushEvents) log.append(node('li', `第 ${event.gap + 1} 次出场前已清刷 ${event.target}，该点累计次数已清零`));
    panel.append(log);
  }
}
