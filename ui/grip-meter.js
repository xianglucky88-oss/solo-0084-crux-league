import { byId } from './dom.js';
import { capacity } from '../domain/load.js';

export function gripMeter(attempt) {
  const value = attempt?.stamina ?? 0;
  const meter = byId('stamina');
  meter.max = capacity;
  meter.value = value;
  byId('stamina-label').textContent = `${value}/${capacity}`;
}
