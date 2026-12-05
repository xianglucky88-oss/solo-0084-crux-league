import { byId } from './dom.js';
import { analyze, CEILING_GRIP, describeActions } from '../domain/publish.js';
import {
  studioSamples, loadSample, cloneWall, moveHold, nudgeHold,
  setHoldGrip, setSlope, sameWall, GRIPS, SLOPES,
} from '../domain/studio.js';
import { startAttempt } from '../domain/attempt.js';
import { options, move } from '../domain/movement.js';
import { rest, restGain } from '../domain/recovery.js';
import { gripName } from '../domain/holds.js';
import { renderStudioWall } from './studio-wall.js';

const GRIP_LABEL = Object.freeze({ jug: '大把手', edge: '薄边', pinch: '捏点' });
const ROLE_LABEL = Object.freeze({ start: '起点', zone: '区点', top: '顶点', move: '岩点' });

function firstSelectable(wall) {
  return wall.holds.find(point => point.grip === 'jug' && point.role !== 'start')?.id ?? wall.holds[0].id;
}

function h(tag, options = {}, ...children) {
  const element = document.createElement(tag);
  if (options.class) element.className = options.class;
  if (options.type) element.setAttribute('type', options.type);
  if (options.text !== undefined) element.textContent = options.text;
  for (const [key, value] of Object.entries(options.attrs ?? {})) element.setAttribute(key, String(value));
  for (const [key, value] of Object.entries(options.props ?? {})) {
    try { element[key] = value; } catch { /* 某些宿主环境只允许属性赋值 */ }
  }
  for (const child of children.flat(Infinity)) {
    if (child != null) element.append(child);
  }
  return element;
}

let sampleId = 'fork-practice';
let draft = loadSample(sampleId);
let selectedId = firstSelectable(draft);
let report = analyze(draft);
let published = null;
let trial = null;
let guideIndex = null; // null 表示自由手动；数字表示下一条待执行的建议动作下标
let trace = [];
let autoTimer = null;
let autoToken = 0;
let samplesPopulated = false;

function studioNotice(message, failed = false) {
  const element = byId('studio-notice');
  element.textContent = message;
  element.dataset.failed = String(failed);
}

function clampGrip(value) {
  const parsed = Number(value);
  const grip = Number.isInteger(parsed) ? parsed : CEILING_GRIP;
  return Math.min(CEILING_GRIP, Math.max(1, grip));
}

function stopAuto() {
  autoToken += 1;
  if (autoTimer !== null) {
    clearTimeout(autoTimer);
    autoTimer = null;
  }
  const button = byId('studio-auto');
  if (button) button.textContent = '按路线自动走完';
}

function drawSampleSelect() {
  const select = byId('studio-sample');
  if (!samplesPopulated) {
    select.replaceChildren(...studioSamples.map(sample =>
      h('option', { props: { value: sample.id }, text: sample.name })));
    samplesPopulated = true;
  }
  select.value = sampleId;
}

function drawWall() {
  const choices = trial ? options(draft, trial) : [];
  renderStudioWall(byId('studio-wall'), draft, { selectedId, trial, choices }, {
    onSelect: id => {
      selectedId = id;
      drawEditor();
      drawWall();
    },
    onMove: id => trialMove(id),
    onCommitDrag: (id, x, y) => {
      selectedId = id;
      commitEdit(moveHold(draft, id, x, y, { step: 0.5 }),
        `已移动 ${id} 到坐标 (${x.toFixed(1)}, ${y.toFixed(1)})，发布检查已同步更新。`);
    },
  });
}

function drawEditor() {
  const panel = byId('studio-selected');
  panel.replaceChildren();
  const point = draft.holds.find(item => item.id === selectedId);
  if (!point) {
    panel.append(h('p', { class: 'muted', text: '点击墙面上的岩点选中，然后移动、换抓姿。' }));
  } else {
    panel.append(h('p', { class: 'selected-head', text: `${point.id} · ${ROLE_LABEL[point.role] ?? '岩点'} · 当前抓姿 ${GRIP_LABEL[point.grip]}` }));
    const xInput = h('input', { attrs: { id: 'studio-coord-x', type: 'number', step: '0.5', min: '0', max: '9' }, props: { value: point.x } });
    const yInput = h('input', { attrs: { id: 'studio-coord-y', type: 'number', step: '0.5', min: '0', max: '12' }, props: { value: point.y } });
    const coords = h('div', { class: 'controls coord-row' },
      h('label', { text: 'X ' }, xInput),
      h('label', { text: 'Y ' }, yInput));
    xInput.addEventListener('change', commitCoordinates);
    yInput.addEventListener('change', commitCoordinates);
    panel.append(coords);

    const pad = h('div', { class: 'nudge-pad' });
    const nudges = [
      ['↑ 上移', 0, 1, 'up'], ['← 左移', -1, 0, 'left'],
      ['→ 右移', 1, 0, 'right'], ['↓ 下移', 0, -1, 'down'],
    ];
    for (const [label, dx, dy, dir] of nudges) {
      const button = h('button', { type: 'button', class: `nudge nudge-${dir}`, text: label });
      button.addEventListener('click', () => commitEdit(nudgeHold(draft, point.id, dx, dy),
        `${point.id} 已${dy === 1 ? '上移' : dy === -1 ? '下移' : dx === -1 ? '左移' : '右移'}一格。`));
      pad.append(button);
    }
    panel.append(pad);

    const gripRow = h('div', { class: 'seg-row', attrs: { role: 'group', 'aria-label': '抓姿' } });
    for (const grip of GRIPS) {
      const button = h('button', {
        type: 'button', class: 'seg', text: GRIP_LABEL[grip],
        attrs: { 'aria-pressed': String(point.grip === grip) },
      });
      if (point.grip === grip) button.classList.add('seg-active');
      button.addEventListener('click', () => {
        if (point.grip === grip) return;
        commitEdit(setHoldGrip(draft, point.id, grip),
          `${point.id} 的抓姿已换成「${GRIP_LABEL[grip]}」${grip === 'jug' ? '，该点可休息一次。' : '，不能休息。'}`);
      });
      gripRow.append(button);
    }
    panel.append(h('p', { class: 'field-label', text: '抓姿（决定动作耗力；只有大把手且非起点可休息）' }), gripRow);
  }

  const slopeRow = byId('studio-slopes');
  slopeRow.replaceChildren();
  for (const slope of SLOPES) {
    const button = h('button', {
      type: 'button', class: 'seg', text: `${slope.name}（回复 ${3 - slope.overhang}）`,
      attrs: { 'aria-pressed': String(draft.overhang === slope.overhang) },
    });
    if (draft.overhang === slope.overhang) button.classList.add('seg-active');
    button.addEventListener('click', () => {
      if (draft.overhang === slope.overhang) return;
      commitEdit(setSlope(draft, slope.overhang), `坡度已设为「${slope.name}」：每次休息回复 ${3 - slope.overhang} 格；转角/仰角下非大把手动作额外 +1 耗力。`);
    });
    slopeRow.append(button);
  }
}

function blockerCard(blocker) {
  const badge = h('span', {
    class: `badge ${blocker.kind === 'out-of-reach' ? 'badge-reach' : 'badge-grip'}`,
    text: blocker.kind === 'out-of-reach' ? '够不到' : '够得着但抓不住',
  });
  return h('li', { class: `blocker blocker-${blocker.kind}` },
    h('div', { class: 'blocker-head' }, badge, h('strong', { text: `${blocker.label} ${blocker.holdId}` })),
    h('p', { text: blocker.message }));
}

function drawReport() {
  const panel = byId('studio-report');
  panel.replaceChildren();
  const banner = h('div', { class: `report-banner ${report.publishable ? 'ok' : 'bad'}` },
    h('strong', { text: report.publishable
      ? `发布检查通过：最低起攀握力 ${report.minGrip} / ${report.ceiling} 格`
      : `发布检查未通过：上限握力 ${report.ceiling} 格下仍无法登顶` }),
    h('p', { text: report.publishable
      ? '存在一条按现行规则可走完的路线；发布后选手可以用该最低握力试攀。'
      : '这次编辑已保留在布线台上，可继续修改岩点位置、抓姿或坡度后重新检查。' }));
  panel.append(banner);

  // 动作最少路线核对
  if (report.shortest) {
    const shortestCard = h('div', { class: 'report-card' },
      h('h3', { text: '动作最少的路线' }),
      h('p', { class: 'route-chips', text: report.shortest.path.join(' → ') }),
      h('p', { text: `共 ${report.shortest.moves} 跳，全程不休息的动作耗力合计 ${report.shortest.effort}（上限 ${report.ceiling}）。` }));
    const audit = report.shortestAudit;
    if (audit?.ok) {
      shortestCard.append(h('p', { class: 'audit-ok', text: `上限握力下可沿此线登顶，终点剩余 ${audit.stamina} 格。` }));
    } else {
      const nextTarget = report.shortest.path[(audit?.steps?.length ?? 0) + 1];
      shortestCard.append(h('p', { class: 'audit-bad',
        text: `上限握力下实算：走到 ${audit?.failedAt ?? '起点'}（剩余 ${audit?.stamina ?? 0} 格）后，再抓 ${nextTarget ?? '下一岩点'} 时耗力不足——最少动作路线会耗尽握力。` }));
    }
    panel.append(shortestCard);
  }

  // 可照走路线
  if (report.route && report.audit) {
    const card = h('div', { class: 'report-card route-card' },
      h('h3', { text: `可照着走完的路线（最低起攀握力 ${report.minGrip}）` }),
      h('p', { class: 'route-chips', text: report.route.path.join(' → ') }));
    const list = h('ol', { class: 'route-steps' });
    const descriptions = describeActions(draft, report.route.actions);
    report.route.actions.forEach((action, index) => {
      const stamina = report.audit.steps[index]?.stamina;
      list.append(h('li', { class: action.kind === 'rest' ? 'step-rest' : 'step-move' },
        h('span', { class: 'step-no', text: String(index + 1) }),
        h('span', { class: 'step-text', text: descriptions[index]?.text ?? action.kind }),
        h('span', { class: 'step-stamina', text: `握力 ${stamina}` })));
    });
    card.append(list);
    card.append(h('p', { class: 'audit-ok',
      text: `一致性重放：用实玩引擎按此序列、以 ${report.minGrip} 格起攀，${report.audit.topped ? '成功登顶' : '未登顶'}，终点剩余 ${report.audit.stamina} 格，每一步握力均 ≥ 0。` }));
    panel.append(card);
  }

  // 上限握力下的可达性诊断
  const diag = report.diagnostics;
  const diagCard = h('div', { class: 'report-card' },
    h('h3', { text: `上限握力 ${diag.grip} 下实际能到的岩点` }),
    h('div', { class: 'reach-chips' },
      ...diag.highestReachable.slice(0, 6).map(point => h('span', { class: 'reach-chip',
        text: `${point.id} · y${point.y} · ${gripName[point.grip]} · 最佳剩 ${point.bestStamina}` }))),
    h('h4', { text: '下一处阻断分类' }));
  if (!diag.blockers.length) {
    diagCard.append(h('p', { class: 'audit-ok', text: '所有岩点（含顶点）都可在该握力下到达。' }));
  } else {
    const order = { top: 0, zone: 1, move: 2 };
    const sorted = [...diag.blockers].sort((a, b) => (order[a.role] ?? 9) - (order[b.role] ?? 9) || b.y - a.y);
    diagCard.append(h('ul', { class: 'blocker-list' }, ...sorted.map(blockerCard)));
  }
  panel.append(diagCard);
}

function drawTrial() {
  const gripInput = byId('studio-grip');
  const meter = byId('studio-stamina');
  const label = byId('studio-stamina-label');
  const shownGrip = trial?.maxStamina ?? clampGrip(gripInput.value);
  meter.max = shownGrip;
  meter.value = trial ? trial.stamina : clampGrip(gripInput.value);
  label.textContent = trial ? `${trial.stamina}/${trial.maxStamina}` : `待开始（${clampGrip(gripInput.value)}）`;

  const moves = byId('studio-moves');
  moves.replaceChildren();
  if (!trial) {
    moves.append(h('p', { class: 'muted', text: '设置起攀握力后点「开始/重置试攀」，或直接点「按路线自动走完」核对发布路线。' }));
  } else {
    for (const choice of options(draft, trial)) {
      const button = h('button', {
        type: 'button',
        text: `${choice.id} ${gripName[choice.grip]} · ${choice.cost} 握力`,
        props: { disabled: choice.cost > trial.stamina },
      });
      button.addEventListener('click', () => trialMove(choice.id));
      moves.append(button);
    }
  }
  const restButton = byId('studio-rest');
  restButton.disabled = !trial || trial.state !== 'climbing' || restGain(draft, trial) === 0;
  byId('studio-step-route').disabled = !report.publishable;
  byId('studio-auto').disabled = !report.publishable && autoTimer === null;

  const tracePanel = byId('studio-trace');
  tracePanel.replaceChildren(...trace.map(line => h('li', { text: line })));
}

function drawPublishState() {
  const button = byId('studio-publish');
  const status = byId('studio-publish-status');
  const dirty = byId('studio-dirty');
  button.disabled = !report.publishable;
  button.textContent = published ? '重新发布线路' : '发布线路';
  if (published && sameWall(draft, published.wall)) {
    status.textContent = `已发布：最低起攀握力 ${published.minGrip}，路线 ${published.path.join(' → ')}。`;
    dirty.textContent = '当前草稿与已发布版本一致';
    dirty.className = 'studio-dirty clean';
  } else if (published) {
    status.textContent = `已发布版本要求最低握力 ${published.minGrip}；草稿之后有修改，请重新检查并发布。`;
    dirty.textContent = '草稿有未发布修改';
    dirty.className = 'studio-dirty dirty';
  } else {
    status.textContent = report.publishable
      ? `检查通过：最低起攀握力 ${report.minGrip}，可以发布。`
      : '检查未通过，不能发布；编辑稿会一直保留。';
    dirty.textContent = '未发布';
    dirty.className = 'studio-dirty';
  }
}

function drawStudio() {
  drawSampleSelect();
  byId('studio-title').textContent = `${draft.name} · 坡度：${SLOPES[draft.overhang].name}`;
  drawWall();
  drawEditor();
  drawReport();
  drawTrial();
  drawPublishState();
}

function commitEdit(nextWall, message) {
  stopAuto();
  draft = nextWall;
  report = analyze(draft);
  trial = null;
  guideIndex = null;
  trace = [];
  drawStudio();
  if (message) studioNotice(message);
}

function commitCoordinates() {
  const x = Number(byId('studio-coord-x').value);
  const y = Number(byId('studio-coord-y').value);
  if (!Number.isFinite(x) || !Number.isFinite(y)) {
    studioNotice('坐标必须是数字。', true);
    return;
  }
  commitEdit(moveHold(draft, selectedId, x, y, { step: null }), `${selectedId} 坐标已更新，发布检查已同步。`);
}

function beginTrial(grip) {
  stopAuto();
  const gripValue = clampGrip(grip);
  trial = startAttempt(draft, 1, gripValue);
  byId('studio-grip').value = gripValue;
  guideIndex = 0;
  trace = [`以起攀握力 ${gripValue} 从起点 ${trial.at} 开始试攀（每个休息点全程只能休息一次）。`];
}

function trialMove(id) {
  if (!trial) {
    studioNotice('请先开始试攀。', true);
    return;
  }
  try {
    trial = move(draft, trial, id);
    guideIndex = null;
    trace.push(`手动移动到 ${id}，剩余握力 ${trial.stamina}。`);
    if (trial.state === 'topped') {
      stopAuto();
      studioNotice(`登顶成功！实际路径：${trial.path.join(' → ')}。`);
    }
    drawStudio();
  } catch (error) {
    studioNotice(error.message, true);
  }
}

function trialRest() {
  if (!trial) return;
  try {
    trial = rest(draft, trial);
    guideIndex = null;
    trace.push(`在 ${trial.at} 休息一次，剩余握力 ${trial.stamina}。`);
    drawStudio();
  } catch (error) {
    studioNotice(error.message, true);
  }
}

function applyGuideAction(action) {
  if (!trial) throw new Error('试攀尚未开始。');
  if (action.kind === 'rest') {
    trial = rest(draft, trial);
    trace.push(`建议第 ${guideIndex + 1} 步：在 ${trial.at} 休息，剩余握力 ${trial.stamina}。`);
  } else {
    trial = move(draft, trial, action.target);
    trace.push(`建议第 ${guideIndex + 1} 步：移动到 ${action.target}，剩余握力 ${trial.stamina}。`);
  }
  if (trial.state === 'topped') {
    studioNotice(`建议路线照走完成并登顶：${trial.path.join(' → ')}，全程握力未扣成负数。`);
  }
}

function guidedStep() {
  if (!report.publishable || !report.route) {
    studioNotice('当前稿件的发布检查未通过，没有可照走的路线。', true);
    return;
  }
  const actions = report.route.actions;
  if (guideIndex === null || guideIndex >= actions.length) beginTrial(report.minGrip);
  try {
    applyGuideAction(actions[guideIndex]);
    guideIndex += 1;
  } catch (error) {
    stopAuto();
    studioNotice(`建议路线第 ${guideIndex + 1} 步执行失败：${error.message}`, true);
    return;
  }
  drawStudio();
}

function toggleAuto() {
  if (autoTimer !== null) {
    stopAuto();
    studioNotice('已停止自动照走，可手动继续。');
    return;
  }
  if (!report.publishable || !report.route) {
    studioNotice('发布检查未通过，没有可自动照走的路线。', true);
    return;
  }
  beginTrial(report.minGrip);
  const token = ++autoToken;
  byId('studio-auto').textContent = '停止自动';
  drawStudio();
  const tick = () => {
    if (token !== autoToken) return;
    if (guideIndex === null || guideIndex >= report.route.actions.length) {
      stopAuto();
      drawStudio();
      return;
    }
    try {
      applyGuideAction(report.route.actions[guideIndex]);
      guideIndex += 1;
    } catch {
      stopAuto();
      drawStudio();
      return;
    }
    drawStudio();
    if (trial.state === 'topped') {
      stopAuto();
      return;
    }
    autoTimer = setTimeout(tick, 420);
  };
  autoTimer = setTimeout(tick, 320);
}

function publish() {
  report = analyze(draft);
  if (!report.publishable) {
    drawStudio();
    studioNotice(`尚未达到发布条件：最低起攀握力超过上限 ${CEILING_GRIP} 格，或线路几何不通。编辑已保留，请按诊断修改。`, true);
    return;
  }
  published = { minGrip: report.minGrip, path: [...report.route.path], wall: cloneWall(draft) };
  beginTrial(report.minGrip);
  drawStudio();
  studioNotice(`线路已发布：最低起攀握力 ${report.minGrip}，试攀已按该握力开始，可点「按路线自动走完」核对。`);
}

function wireTabs() {
  const matchMode = byId('match-mode');
  const studioMode = byId('studio-mode');
  const tabMatch = byId('tab-match');
  const tabStudio = byId('tab-studio');
  const show = mode => {
    const inStudio = mode === 'studio';
    matchMode.hidden = inStudio;
    studioMode.hidden = !inStudio;
    tabMatch.setAttribute('aria-current', inStudio ? 'false' : 'true');
    tabStudio.setAttribute('aria-current', inStudio ? 'true' : 'false');
    tabMatch.classList.toggle('mode-tab-active', !inStudio);
    tabStudio.classList.toggle('mode-tab-active', inStudio);
    if (inStudio) drawStudio();
  };
  tabMatch.addEventListener('click', () => show('match'));
  tabStudio.addEventListener('click', () => show('studio'));
}

function wireControls() {
  byId('studio-sample').addEventListener('change', event => {
    stopAuto();
    sampleId = event.target.value;
    draft = loadSample(sampleId);
    selectedId = firstSelectable(draft);
    report = analyze(draft);
    published = null;
    trial = null;
    guideIndex = null;
    trace = [];
    drawStudio();
    studioNotice(`已载入样本「${draft.name}」。`);
  });
  byId('studio-reset-sample').addEventListener('click', () => {
    stopAuto();
    draft = loadSample(sampleId);
    selectedId = firstSelectable(draft);
    report = analyze(draft);
    published = null;
    trial = null;
    guideIndex = null;
    trace = [];
    drawStudio();
    studioNotice('已恢复为该样本的初始布局。');
  });
  byId('studio-check').addEventListener('click', () => {
    report = analyze(draft);
    drawReport();
    drawPublishState();
    if (report.publishable) {
      studioNotice(`检查通过：最低起攀握力 ${report.minGrip}，路线 ${report.route.path.join(' → ')}。`);
    } else {
      studioNotice(`检查未通过：上限 ${report.ceiling} 格下无法登顶；最高可达 ${report.diagnostics.highestReachable[0]?.id ?? '起点'} 等岩点，详见诊断。`, true);
    }
  });
  byId('studio-publish').addEventListener('click', publish);
  byId('studio-grip').addEventListener('change', () => drawTrial());
  byId('studio-trial-reset').addEventListener('click', () => {
    beginTrial(byId('studio-grip').value);
    drawStudio();
    studioNotice(`试攀已按 ${trial.maxStamina} 格起攀重置。`);
  });
  byId('studio-trial-exit').addEventListener('click', () => {
    stopAuto();
    trial = null;
    guideIndex = null;
    trace = [];
    drawStudio();
    studioNotice('已回到布线编辑：点击岩点选中，拖动或用方向按钮移动。');
  });
  byId('studio-rest').addEventListener('click', trialRest);
  byId('studio-auto').addEventListener('click', toggleAuto);
  byId('studio-step-route').addEventListener('click', guidedStep);
}

export function initStudio() {
  wireTabs();
  wireControls();
  drawStudio();
}
