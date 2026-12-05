import { node } from './dom.js';

function costText(choice) {
  if (choice.extraCost > 0) return `${choice.cost} 握力（基础 ${choice.baseCost}＋磨损 ${choice.extraCost}）`;
  return `${choice.cost} 握力`;
}

export function showMoves(panel, choices, stamina, act) {
  panel.replaceChildren(...choices.map(choice => {
    const name = `${choice.id} ${choice.label} · ${costText(choice)}`;
    const button = node('button', name, { type: 'button', disabled: choice.cost > stamina });
    button.onclick = () => act(choice.id);
    return button;
  }));
}
