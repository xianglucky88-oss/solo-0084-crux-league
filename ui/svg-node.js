const NS = 'http://www.w3.org/2000/svg';

export function svg(tag, attributes = {}) {
  const value = document.createElementNS(NS, tag);
  for (const [name, setting] of Object.entries(attributes)) value.setAttribute(name, setting);
  return value;
}
