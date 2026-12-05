import { node } from './dom.js';

export function showMoves(panel, choices, stamina, act) {
  panel.replaceChildren(...choices.map(choice => {
    const assistTag = choice.assisted ? ' · 脚点借力' : '';
    const name = `${choice.id} ${choice.label} · ${choice.cost} 握力${assistTag}`;
    const button = node('button', name, { type: 'button', disabled: choice.cost > stamina });
    if (choice.assisted) button.classList.add('move-assisted');
    button.onclick = () => act(choice.id);
    return button;
  }));
}
