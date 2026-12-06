import { node } from './dom.js';

export function showMoves(panel, choices, stamina, act) {
  panel.replaceChildren(...choices.map(choice => {
    const name = `${choice.id} ${choice.label}${choice.hint ?? ''} · ${choice.cost} 握力`;
    const button = node('button', name, { type: 'button', disabled: choice.cost > stamina });
    button.onclick = () => act(choice.id);
    return button;
  }));
}
