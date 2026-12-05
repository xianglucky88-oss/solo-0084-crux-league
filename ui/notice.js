import { byId } from './dom.js';

export function notice(message, failed = false) {
  for (const id of ['notice', 'notice-view']) {
    const element = byId(id);
    if (!element || element.closest('[hidden]')) continue;
    element.textContent = message;
    element.dataset.failed = String(failed);
  }
}

export async function reportFailure(operation) {
  try {
    await operation();
  } catch (error) {
    notice(error.message, true);
  }
}
