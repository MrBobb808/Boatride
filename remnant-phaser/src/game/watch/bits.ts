// The Watch panel's small parts, shared by its pages (ui.ts and ascendTab.ts).

export const el = <K extends keyof HTMLElementTagNameMap>(tag: K, cls = '', text = '') => { const e = document.createElement(tag); if (cls) e.className = cls; if (text) e.textContent = text; return e; };
/** A mark drawn as strokes in a 24 × 24 box. */
export const svg = (d: string) => `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${d}"/></svg>`;
/** Text written only when it changed: the readouts run several times a second. */
export const say = (e: { textContent: string | null }, t: string) => { if (e.textContent !== t) e.textContent = t; };
/** A heading, and its explanation behind a small "i" at its right: the page leads with what can be done. */
export function heading(text: string, help = ''): HTMLElement[] {
  const h = el('div', 'wt-h'), t = el('span', '', text);
  h.appendChild(t);
  if (!help) return [h];
  const i = el('button', 'wt-i', 'i'), p = el('p', 'wt-p', help);
  i.setAttribute('aria-label', `${text}: how it works`); i.setAttribute('aria-expanded', 'false');
  p.hidden = true;
  i.onclick = () => { p.hidden = !p.hidden; i.classList.toggle('on', !p.hidden); i.setAttribute('aria-expanded', String(!p.hidden)); };
  h.appendChild(i);
  return [h, p];
}
