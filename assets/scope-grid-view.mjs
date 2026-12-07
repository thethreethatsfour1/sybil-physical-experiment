// Mounts the separation grid as Scope's primary surface. Reads the same model the page
// already carries (the JSON box stays, as the advanced path), never a second copy.
import { grid, minimumCover, basketState } from './scope-grid.mjs';

const root = document.querySelector('[data-scope-grid]');
const source = document.querySelector('[data-scope] textarea');
if (root && source) {
  const money = (n, c) => new Intl.NumberFormat('en-GB', { style: 'currency', currency: c || 'GBP', maximumFractionDigits: 0 }).format(n);
  const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  let model = null, g = null, best = null;
  const selected = new Set();

  function load() {
    try { model = JSON.parse(source.value); } catch (e) {
      root.querySelector('[data-grid-status]').textContent = `Could not read the model: ${e.message}`;
      return false;
    }
    g = grid(model);
    best = minimumCover(g);
    selected.clear();
    for (const r of g.rows) selected.add(r.id);   // open on what was PROPOSED, so the waste is the first thing you see
    return true;
  }

  function draw() {
    const cur = model.currency;
    // The table is rebuilt on every toggle, which detaches the control the visitor was
    // using. Without this a keyboard user loses focus to <body> after every tick.
    const hadFocus = document.activeElement?.closest?.('[data-pkg]')?.getAttribute('data-pkg') ?? null;
    const st = basketState(g, selected);
    const head = g.pairs.map((pr) => `<th scope="col" class="${st.covered.has(pr.id) ? '' : 'pair-open'}"
        title="${esc(pr.a)} needs ${esc(pr.actions[0])}, ${esc(pr.b)} needs ${esc(pr.actions[1])}"
        abbr="${esc(pr.id)}"><span>${esc(pr.a)}</span><span>${esc(pr.b)}</span></th>`).join('');
    const body = g.rows.map((r) => {
      const on = selected.has(r.id);
      const dead = r.covers.length === 0;
      return `<tr class="${on ? 'row-on' : 'row-off'}${dead ? ' row-dead' : ''}${best?.ids.includes(r.id) ? ' row-min' : ''}">
        <th scope="row"><label><input type="checkbox" data-pkg="${esc(r.id)}" ${on ? 'checked' : ''}>
          <span class="pkg-name">${esc(r.name)}</span></label>
          <span class="pkg-meta">${money(r.cost, cur)} · separates ${r.covers.length} of ${g.pairs.length}${dead ? ' — <b>nothing</b>' : ''}</span></th>
        ${g.pairs.map((pr) => {
    const sep = r.covers.includes(pr.id);
    return `<td class="${sep ? 'sep' : 'nosep'}" aria-label="${esc(r.name)} ${sep ? 'separates' : 'does not separate'} ${esc(pr.id)}">${sep ? '✓' : '·'}</td>`;
  }).join('')}</tr>`;
    }).join('');
    root.querySelector('[data-grid-table]').innerHTML = `<table class="sep-grid">
      <caption>Every pair of worlds that needs telling apart (columns), against every package you could buy (rows)</caption>
      <thead><tr><th scope="col">Work package</th>${head}</tr></thead><tbody>${body}</tbody></table>`;

    const v = root.querySelector('[data-grid-verdict]');
    const deadSpend = st.deadInBasket.reduce((s, r) => s + r.cost, 0);
    v.innerHTML = st.uncovered.length
      ? `<b>${st.uncovered.length} of ${g.pairs.length} pairs are still not separated</b> by what you have selected — ${st.uncovered.slice(0, 4).map((p) => esc(p.id)).join(', ')}${st.uncovered.length > 4 ? '…' : ''}. Those decisions cannot be made from this basket at any price. Basket: ${money(st.cost, cur)}.`
      : `This basket separates all ${g.pairs.length} pairs, so every decision in the model can be made. Basket: <b>${money(st.cost, cur)}</b>${best ? `; the cheapest set that also does it costs <b>${money(best.cost, cur)}</b>` : ''}${st.cost > (best?.cost ?? st.cost) ? ` — you are holding <b>${money(st.cost - best.cost, cur)}</b> that changes no decision you could not already make.` : '.'}`;
    v.className = st.uncovered.length ? 'bench-verdict bad' : 'bench-verdict ok';

    if (hadFocus) root.querySelector(`[data-pkg="${hadFocus}"]`)?.focus();

    root.querySelector('[data-grid-status]').textContent = deadSpend
      ? `${money(deadSpend, cur)} of the selected scope separates no pair at all, so it cannot change any decision in this model. Computed in your browser; nothing was uploaded.`
      : 'Computed in your browser; nothing was uploaded.';
  }

  root.addEventListener('change', (e) => {
    const box = e.target.closest('[data-pkg]');
    if (!box) return;
    const id = box.getAttribute('data-pkg');
    if (box.checked) selected.add(id); else selected.delete(id);
    draw();
  });
  root.addEventListener('click', (e) => {
    const b = e.target.closest('button[data-grid-min],button[data-grid-all],button[data-grid-none]');
    if (!b) return;
    e.preventDefault();
    selected.clear();
    if (b.hasAttribute('data-grid-all')) for (const r of g.rows) selected.add(r.id);
    if (b.hasAttribute('data-grid-min') && best) for (const id of best.ids) selected.add(id);
    draw();
  });
  source.addEventListener('change', () => { if (load()) draw(); });

  if (load()) draw();
}
