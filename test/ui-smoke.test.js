import { test } from 'node:test';
import assert from 'node:assert/strict';

// 最小 DOM 桩：足以运行 ui/app.js 的渲染与点击接线，不依赖第三方库。
class FakeElement {
  constructor(tagName, namespaceURI) {
    this.tagName = tagName;
    this.namespaceURI = namespaceURI;
    this.children = [];
    this.attrs = {};
    this.listeners = {};
    this.style = {};
    this.dataset = {};
    this.className = '';
    this._text = '';
    this.disabled = false;
    this.hidden = false;
    this.max = 12;
    this.value = '';
    this.type = '';
    this.files = [];
    this.onclick = null;
    this.onchange = null;
    this.oninput = null;
  }
  set textContent(value) { this._text = String(value); this.children = []; }
  get textContent() { return this._text + this.children.map(child => child.textContent).join(''); }
  setAttribute(name, value) { this.attrs[name] = String(value); if (name === 'class') this.className = String(value); }
  getAttribute(name) { return Object.hasOwn(this.attrs, name) ? this.attrs[name] : null; }
  append(...kids) { for (const kid of kids) if (kid != null) { kid.parentNode = this; this.children.push(kid); } return this; }
  appendChild(kid) { return this.append(kid); }
  replaceChildren(...kids) { this.children = []; for (const kid of kids) this.append(kid); }
  addEventListener(type, fn) { (this.listeners[type] ??= []).push(fn); }
  emit(type, event = {}) { for (const fn of this.listeners[type] ?? []) fn(event); }
  click(event = {}) { if (this.onclick) this.onclick(event); this.emit('click', event); }
  classList = {
    add: (...names) => { this.className = [...new Set([...this.className.split(/\s+/).filter(Boolean), ...names])].join(' '); },
  };
}

const registry = new Map();
globalThis.document = {
  getElementById(id) {
    if (!registry.has(id)) registry.set(id, new FakeElement('div'));
    return registry.get(id);
  },
  createElement(tag) { return new FakeElement(tag); },
  createElementNS(_ns, tag) { return new FakeElement(tag, _ns); },
};

const { wallMap } = await import('../ui/wall-map.js');
const { practiceWall } = await import('../domain/practice-wall.js');
const { openPractice, practicePlay, practiceView } = await import('../domain/practice.js');

function buttons(panelId) {
  return registry.get(panelId).children.filter(child => child.tagName === 'button');
}
function buttonByText(panelId, prefix) {
  const found = buttons(panelId).find(button => button.textContent.startsWith(prefix));
  assert.ok(found, `面板 ${panelId} 中找不到按钮 ${prefix}；实际：${buttons(panelId).map(b => b.textContent).join(' | ')}`);
  return found;
}
function svgOf(panelId) { return registry.get(panelId).children.find(child => child.tagName === 'svg'); }
function clickId(id) { registry.get(id).click(); }

test('wallMap 渲染脚点并把点击接到踩脚/出手回调', () => {
  const session = openPractice();
  const view = practiceView(session);
  const panel = new FakeElement('div');
  const calls = [];
  wallMap(panel, practiceWall, session.attempt, view.choices, {
    stanceFoot: null, footIds: new Set(['F0']),
    onMove: id => calls.push(['move', id]), onStepFoot: id => calls.push(['foot', id]),
  });
  const svg = panel.children[0];
  const footMarkers = svg.children.filter(el => el.tagName === 'polygon' && el.listeners.click);
  assert.equal(footMarkers.length, 1, '只有 F0 脚点菱形可点击（助力箭头不可点）');
  footMarkers[0].emit('click');
  assert.deepEqual(calls, [['foot', 'F0']]);

  // 踩稳后：R1/L1/R2 三个手点可点，R1/R2 带借力描边，点击 R2 触发 onMove。
  const stepped = practicePlay(session, { kind: 'foot', target: 'F0' });
  const aided = practiceView(stepped);
  const panel2 = new FakeElement('div');
  const calls2 = [];
  wallMap(panel2, practiceWall, stepped.attempt, aided.choices, {
    stanceFoot: 'F0', footIds: new Set(['F0']),
    onMove: id => calls2.push(['move', id]), onStepFoot: id => calls2.push(['foot', id]),
  });
  const clickableCircles = panel2.children[0].children.filter(el => el.tagName === 'circle' && el.listeners.click);
  assert.equal(clickableCircles.length, 3, 'R1、L1、R2 三个可达手点可点');
  const strokeByOrder = clickableCircles.map(circle => circle.attrs['stroke-width']);
  assert.deepEqual(strokeByOrder, ['4', '2', '4'], 'R1/R2 借力描边加粗，L1 保持原样');
  clickableCircles[2].emit('click');
  assert.deepEqual(calls2, [['move', 'R2']]);
});

test('app 端到端：切练习墙→踩脚→提示与扣力一致→抓 R2 后不能再借 F0', async () => {
  await import('../ui/app.js'); // 安装真实控制器并完成首屏绘制（比赛模式）
  assert.deepEqual(buttons('moves').map(b => b.textContent), ['P1 大把手 · 1 握力', 'P2 薄边 · 3 握力']);

  clickId('mode-practice');
  assert.equal(registry.get('stance-label').textContent, '站姿：空脚 · 无脚点借力');
  assert.deepEqual(buttons('foot-controls').map(b => b.textContent), ['踩上 F0（向右借力）']);
  assert.deepEqual(buttons('moves').map(b => b.textContent), ['R1 薄边 · 3 握力', 'L1 薄边 · 3 握力']);
  assert.ok(svgOf('wall'), '练习墙 SVG 已渲染（含负坐标适配）');

  // 踩稳 F0
  buttonByText('foot-controls', '踩上 F0').click();
  assert.equal(registry.get('stance-label').textContent, '站姿：踩稳 F0 · 向右借力');
  assert.equal(registry.get('stamina-label').textContent, '12/12', '踩脚不扣握力');
  assert.deepEqual(buttons('moves').map(b => b.textContent), [
    'R1 薄边 · 2 握力 · 脚点借力',
    'L1 薄边 · 3 握力',
    'R2 薄边 · 3 握力 · 脚点借力',
  ]);
  assert.equal(buttonByText('foot-controls', '抬离脚点').textContent, '抬离脚点 F0');

  // 按提示抓 R2：实际扣 3 格，与提示一致
  buttonByText('moves', 'R2').click();
  assert.equal(registry.get('stamina-label').textContent, '9/12');
  assert.equal(registry.get('stance-label').textContent, '站姿：空脚 · 无脚点借力', '抓新点后原脚点失效');
  assert.deepEqual(buttons('moves').map(b => b.textContent), ['R1 薄边 · 2 握力'], 'R3 不在提示中，之后只剩 R1 可走');
  assert.equal(registry.get('notice')._text, '已抓到岩点，握力按落点提示扣除。');

  // 重置练习 → 重新踩脚 → 抬脚不增减握力
  clickId('practice-reset');
  assert.equal(registry.get('stamina-label').textContent, '12/12');
  buttonByText('foot-controls', '踩上 F0').click();
  buttonByText('foot-controls', '抬离脚点').click();
  assert.equal(registry.get('stamina-label').textContent, '12/12');
  assert.equal(registry.get('stance-label').textContent, '站姿：空脚 · 无脚点借力');
  assert.deepEqual(buttons('moves').map(b => b.textContent), ['R1 薄边 · 3 握力', 'L1 薄边 · 3 握力']);

  // 回到比赛模式，原交互与握力规则不变（P2 扣 3，P4 扣 1，余 8）
  clickId('mode-match');
  assert.equal(registry.get('stance-label').textContent, '本岩壁未启用脚点，按原规则判断可达与耗力。');
  assert.ok(registry.get('foot-controls').textContent.includes('当前岩壁未启用脚点，仍按原规则攀爬。'));
  buttonByText('moves', 'P2').click();
  assert.equal(registry.get('stamina-label').textContent, '9/12');
  buttonByText('moves', 'P4').click();
  assert.equal(registry.get('stamina-label').textContent, '8/12');
});
