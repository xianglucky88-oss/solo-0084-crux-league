import { openViewMatch } from './view-match.js';
import { judgePlan } from './view-judge.js';
import { recordMark } from './marks.js';
import { walls } from './walls.js';
import { competitors } from './turns.js';

export const viewRecordFormat = 'crux-view-1';

// 序列化整个观线赛。handoff 阶段保存后恢复，第一人的锁定结果原样保留，
// 不要求其回来重交，第二人也无法提前看到第一人信息。
export function serializeView(state) {
  return JSON.stringify({
    format: viewRecordFormat,
    wallIndex: state.wallIndex,
    phase: state.phase,
    activeAthlete: state.activeAthlete,
    plans: state.plans,
    results: state.results,
    wallRounds: state.wallRounds,
    marks: state.marks,
  }, null, 2);
}

export function restoreView(text) {
  if (typeof text !== 'string' || text.length > 64000) throw new Error('记录文件太大。');
  let record;
  try { record = JSON.parse(text); } catch { throw new Error('记录文件不是有效的 JSON。'); }
  if (record?.format !== viewRecordFormat) throw new Error('观线赛记录版本不受支持。');
  const base = openViewMatch();
  const restored = {
    ...base,
    wallIndex: record.wallIndex,
    phase: record.phase,
    activeAthlete: record.activeAthlete,
    plans: record.plans ?? [null, null],
    results: record.results ?? [null, null],
    wallRounds: record.wallRounds ?? [],
    marks: record.marks ?? rebuildMarks(record.wallRounds ?? []),
  };
  validate(restored);
  return restored;
}

function rebuildMarks(wallRounds) {
  const marks = [];
  for (const round of wallRounds) {
    const wall = walls.find(item => item.id === round.wall);
    round.results.forEach((result, athlete) => {
      marks.push(recordMark({ wall, athlete, number: 1 }, {
        number: 1, path: result.path, stamina: result.remaining,
        zone: result.zone, state: result.state,
      }));
    });
  }
  return marks;
}

function validate(state) {
  if (!Number.isInteger(state.wallIndex) || state.wallIndex < 0 || state.wallIndex >= walls.length) {
    throw new Error('观线赛记录的岩壁序号无效。');
  }
  if (!['view', 'plan', 'handoff', 'review', 'finished'].includes(state.phase)) throw new Error('观线赛记录的阶段无效。');
  if (state.phase === 'finished' && state.wallIndex !== walls.length - 1) throw new Error('观线赛终场状态与岩壁序号不一致。');
  if (!Array.isArray(state.plans) || state.plans.length !== competitors.length) throw new Error('观线赛走法记录无效。');
  if (!Array.isArray(state.results) || state.results.length !== competitors.length) throw new Error('观线赛裁定记录无效。');
  // 恢复后重新裁定锁定走法，确认保存内容没有被篡改。
  const wall = walls[state.wallIndex];
  state.results.forEach((result, athlete) => {
    if (!result || !state.plans[athlete]) return;
    const checked = judgePlan(wall, state.plans[athlete]);
    if (checked.endReason !== result.endReason || checked.remaining !== result.remaining) {
      throw new Error('观线赛记录的裁定结果与走法不一致。');
    }
  });
}
