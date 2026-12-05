import { turn, competitors, scheduleLength } from './turns.js';
import { gripName } from './holds.js';
import { handChoices } from './two-hand-movement.js';
import { restGainV2 } from './two-hand-recovery.js';
import { handName } from './hands.js';

// 双手比赛的界面视图：为当前选中的手提供可达选项与休息恢复量。
export function currentViewV2(match, hand = 'L') {
  const current = turn(match.index);
  if (!current) return { caption: '比赛结束', summary: '可下载整场记录，或重新开赛。', wall: null, choices: [] };
  const { wall, athlete, number } = current;
  const attempt = match.attempt;
  const choices = handChoices(wall, attempt, hand).map(point => ({ ...point, label: gripName[point.grip] }));
  const recovery = restGainV2(wall, attempt, hand);
  const stateText = attempt.state === 'topOne'
    ? `只触顶一手（${handName[attempt.topHand]}在顶点）：等待${handName[attempt.topHand === 'L' ? 'R' : 'L']}并握`
    : attempt.state === 'topped' ? '双手并握登顶' : '双手攀爬中';
  return {
    wall,
    caption: `${competitors[athlete]} · ${wall.name}`,
    summary: `全场第 ${match.index + 1}/${scheduleLength} 次出场，本站第 ${number} 次尝试 · ${stateText}`,
    choices,
    hand,
    recovery,
    handPositions: { ...attempt.hands },
    state: attempt.state,
    topHand: attempt.topHand,
  };
}
