import { node } from './dom.js';

export function showMoves(panel, choices, stamina, act, handLabel = '') {
  panel.replaceChildren(...choices.map(choice => {
    const handPrefix = handLabel ? `${handLabel} · ` : '';
    const returnTag = choice.viaReturn ? ' · 回握边' : '';
    const name = `${handPrefix}${choice.id} ${choice.label} · ${choice.cost} 握力${returnTag}`;
    const button = node('button', name, { type: 'button', disabled: choice.cost > stamina });
    button.onclick = () => act(choice.id);
    return button;
  }));
}
