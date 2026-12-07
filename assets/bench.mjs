import {
  solve, certify, verify, evaluatePlan, STEPS, STEP_LABELS, DEFAULT_INPUT, DEFAULT_PRICES, VERSION,
} from './bench-model.mjs';
import { board, purchasesFrom, distanceToDefensible, cliff, planKey, RUNGS } from './bench-board.mjs';

const root = document.querySelector('[data-bench]');
if (root) {
  root.removeAttribute('disabled');
  // the board sits OUTSIDE the situation fieldset, so look in the page too
  const q = (sel) => root.querySelector(sel) || document.querySelector(sel);
  const status = q('[data-status]');
  const num = (name) => Number(root.querySelector(`[name="${name}"]`).value);
  const flag = (name) => root.querySelector(`[name="${name}"]`).checked;

  const readInput = () => ({
    revision: flag('revision'), handoff: flag('handoff'),
    independence: flag('independence'), serialRename: flag('serialRename'),
    signal: num('signal'), loading: num('loading'),
    varA: DEFAULT_INPUT.varA, varB: DEFAULT_INPUT.varB,
  });
  const readPrices = () => Object.fromEntries(STEPS.map((k) => [k, num(`price_${k}`)]));

  let current = null;
  let standing = null;      // the plan the visitor is standing on. null = follow the optimum.
  let pinned = false;       // true once they have chosen a cell themselves

  const money = (n) => (n === null || n === undefined ? '—' : String(n));
  const label = (steps) => (steps.length ? steps.map((s) => s).join(' + ') : 'buy nothing');

  // ---- shareable state, in the URL, no server ----
  const b64 = (s) => btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  const unb64 = (s) => atob(s.replace(/-/g, '+').replace(/_/g, '/'));
  function writeHash() {
    const payload = { i: readInput(), p: readPrices(), s: pinned ? standing : null };
    history.replaceState(null, '', `#b=${b64(JSON.stringify(payload))}`);
  }
  function readHash() {
    const m = /#b=([A-Za-z0-9\-_]+)/.exec(location.hash);
    if (!m) return false;
    try {
      const p = JSON.parse(unb64(m[1]));
      for (const [k, v] of Object.entries(p.i ?? {})) {
        const el = root.querySelector(`[name="${k}"]`);
        if (!el) continue;
        if (el.type === 'checkbox') el.checked = Boolean(v); else el.value = String(v);
      }
      for (const [k, v] of Object.entries(p.p ?? {})) {
        const el = root.querySelector(`[name="price_${k}"]`);
        if (el) el.value = String(v);
      }
      if (typeof p.s === 'string') { standing = p.s; pinned = true; }
      return true;
    } catch { return false; }
  }

  // ---- the board ----
  function drawBoard(cells, standKey) {
    const ranks = q('[data-board-ranks]');
    const byRank = [0, 1, 2, 3, 4, 5, 6].map((r) => cells.filter((c) => c.rank === r)
      .sort((a, b) => a.cost - b.cost || a.key.localeCompare(b.key)));
    ranks.innerHTML = byRank.map((row, r) => `
      <li class="board-rank"><span class="board-rank-n" aria-hidden="true">${r}</span>
        <span class="board-row" role="group" aria-label="${r} purchase${r === 1 ? '' : 's'}">${row.map((c) => `
          <button type="button" class="cell rung${c.rung}${c.key === standKey ? ' here' : ''}"
            data-cell="${c.key}" aria-pressed="${c.key === standKey}"
            aria-label="${c.steps.length ? c.steps.map((s) => STEP_LABELS[s]).join(', ') : 'buy nothing'} — cost ${c.cost} — ${RUNGS[c.rung].name}"
            title="${label(c.steps)} · cost ${c.cost} · ${RUNGS[c.rung].name}"
          ><span class="cell-badge" aria-hidden="true">${RUNGS[c.rung].badge}</span><span class="cell-cost">${c.cost}</span></button>`).join('')}
        </span></li>`).join('');
    const counts = [0, 1, 2].map((r) => cells.filter((c) => c.rung === r).length);
    q('[data-board-legend]').innerHTML = RUNGS.map((g, i) => `<span class="legend-item"><span class="cell rung${g.id}" aria-hidden="true"><span class="cell-badge">${g.badge}</span></span> <b>${counts[i]}</b> ${g.name}</span>`).join('')
      + `<span class="legend-item legend-note">The fourth combination — evidence gone but the contrast still separating — occurred <b>0</b> times in 319,488 plan evaluations across 4,992 situations, so this is a three-rung ladder and not a 2×2.</span>`;
  }

  function drawMoves(cells, standKey) {
    const me = cells.find((c) => c.key === standKey);
    const moves = purchasesFrom(cells, standKey);
    q('[data-standing]').innerHTML = me
      ? `You are standing on <b>${label(me.steps)}</b> — cost <b>${me.cost}</b>, ${RUNGS[me.rung].name}.`
        + (me.rung === 2 ? '' : (() => {
          const d = distanceToDefensible(cells, standKey);
          return d === null
            ? ' <b>Nothing on this board is defensible at these settings</b>, so there is no number of purchases that fixes it — the margin or the policy has to move.'
            : ` The nearest defensible plan is <b>${d} purchase${d === 1 ? '' : 's'}</b> away.`;
        })())
      : '';
    const harmful = moves.filter((m) => !m.selling && m.worseOff).length;
    q('[data-moves]').innerHTML = moves.map((m) => `<tr class="${m.worseOff ? 'move-worse' : m.betterOff ? 'move-better' : ''}">
      <th scope="row">${m.selling ? 'Give up: ' : ''}${STEP_LABELS[m.buy]}</th>
      <td>${m.delta >= 0 ? '+' : ''}${m.delta}</td>
      <td>${m.worseOff ? '<b>takes a standing away from you</b>' : m.betterOff ? 'moves you up a rung' : 'changes nothing about your standing'} → ${RUNGS[m.to.rung].name}</td>
      <td><button type="button" data-cell="${m.to.key}">stand here</button></td></tr>`).join('')
      + `<tr class="move-note"><td colspan="4">${harmful} of the ${moves.filter((m) => !m.selling).length} purchases available from here would make you <b>worse off</b>. Across the whole board it is <b>38 of 192</b>. That is why this page prices every move instead of recommending one.</td></tr>`;
  }

  function drawCliff(input, prices, standKey) {
    const c = cliff(input, prices, standKey);
    const el = q('[data-cliff]');
    if (c.anyFloor === null) {
      el.innerHTML = `<b>At margin ${c.at} nothing on the board is defensible.</b> Raise it and watch the cells light up.`;
      el.className = 'bench-verdict bad';
      return;
    }
    const mine = c.mineFloor === null
      ? 'The plan you are standing on is not defensible here at all.'
      : `The plan you are standing on survives down to a declared margin of <b>${c.mineFloor}</b>; at <b>${c.mineFloor - 1}</b> it stops separating release from rework.`;
    el.innerHTML = `${mine} The <em>whole board</em> goes dark below <b>${c.anyFloor}</b>. Drag the margin to see it happen.`;
    el.className = 'bench-verdict';
  }

  async function run() {
    const input = readInput(); const prices = readPrices();
    const result = solve(input, prices);
    current = await certify(result);
    const o = result.optimum;
    const cells = board(input, prices);
    if (!pinned || !cells.some((c) => c.key === standing)) {
      standing = o ? planKey(o.steps) : (cells.filter((c) => c.rung === 2)[0]?.key ?? planKey(result.doNothing.steps));
    }

    drawBoard(cells, standing);
    drawMoves(cells, standing);
    drawCliff(input, prices, standing);

    q('[data-verdict]').textContent = o
      ? `Cheapest valid route back to a decision: ${o.cost} units.`
      : 'No plan on the board gets you back to a defensible decision.';
    q('[data-verdict]').className = o ? 'bench-verdict ok' : 'bench-verdict bad';

    q('[data-plan]').innerHTML = o
      ? o.steps.map((s) => `<li>${STEP_LABELS[s]} <span class="bench-price">${prices[s]}</span></li>`).join('')
        || '<li>Nothing. Your existing evidence already supports the decision.</li>'
      : `<li>Every one of the ${result.planCount} plans fails. ${
        result.plans.filter((p) => p.obligations.length).length} leave an open obligation; the contrast itself aliases the two actions at this margin in ${
        result.plans.filter((p) => p.feasible && !p.obligations.length && !p.ready).length}.</li>`;

    q('[data-compare]').innerHTML = [
      ['Do nothing', money(result.doNothing.cost), result.doNothing.ready ? 'defensible' : result.doNothing.obligations.join('; ') || 'not defensible'],
      ['Outside laboratory package', money(result.outsidePackage.cost), result.outsidePackage.ready ? 'defensible' : 'not defensible'],
      ['Cheapest valid plan', money(o?.cost), o ? 'defensible' : 'none exists'],
    ].map(([k, v, note]) => `<tr><th scope="row">${k}</th><td>${v}</td><td>${note}</td></tr>`).join('');

    const probe = evaluatePlan(input, standing ? standing.split('+') : [], prices);
    q('[data-evidence]').innerHTML = [
      ['Reading A still admissible', probe.admissible.A ? 'yes' : 'no — revoked by the change'],
      ['Reading B still admissible', probe.admissible.B ? 'yes' : 'no — revoked by the change'],
      ['Declared source for B', probe.observedSourceB],
      ['Independent confirmation met', probe.sourceIndependent ? 'yes' : 'no'],
      ['Covariance of the two readings', String(probe.covariance)],
      ['Variance of the contrast', String(probe.varianceDiff)],
      ['Open obligations', probe.obligations.length ? probe.obligations.join('; ') : 'none'],
      ['Observations that alias release with rework', probe.aliased.length ? probe.aliased.join(', ') : 'none'],
    ].map(([k, v]) => `<tr><th scope="row">${k}</th><td>${v}</td></tr>`).join('');

    const c = result.control;
    q('[data-control]').innerHTML = c.disagreements.length === 0
      ? `<p><strong>Control holds, and it is unflattering on purpose.</strong> The matched conventional Boolean encoding — no uncertainty model, no covariance, no decision map — agrees with this bench on all ${c.of} plans and picks the same cheapest cost (${money(c.cheapestCost)}). On these inputs the extra machinery earned nothing. That is the honest reading, and it is why this page claims no novelty.</p>`
      : `<p><strong>Control breaks here.</strong> The conventional encoding disagrees on ${c.disagreements.length} of ${c.of} plans, because ${c.disagreements[0].reason}. Its cheapest cost is ${money(c.cheapestCost)}; this bench finds ${o ? o.cost : 'no valid plan at all'}. A Boolean feasibility check would clear a plan whose measurement can no longer tell the two actions apart.</p>
         <ul>${c.disagreements.slice(0, 4).map((d) => `<li><code>${d.steps.join(' + ') || '(do nothing)'}</code> — conventional: ${d.matched ? 'clear' : 'blocked'}, bench: ${d.bench ? 'clear' : 'blocked'}</li>`).join('')}</ul>`;

    q('[data-digest]').textContent = current.digest;
    q('[data-cert]').textContent = JSON.stringify(current, null, 2);
    status.textContent = `${result.readyCount} of ${result.planCount} plans are defensible. Recomputed in the browser; nothing left this page.`;
    writeHash();
  }

  root.addEventListener('input', () => { run(); });
  document.addEventListener('click', (e) => {
    const btn = e.target.closest('[data-cell]');
    if (!btn) return;
    e.preventDefault();
    standing = btn.getAttribute('data-cell'); pinned = true;
    run();
  });
  q('[data-follow]')?.addEventListener('click', (e) => {
    e.preventDefault(); pinned = false; run();
  });
  q('[data-reset]')?.addEventListener('click', (e) => {
    e.preventDefault();
    for (const [k, v] of Object.entries({ ...DEFAULT_INPUT })) {
      const el = root.querySelector(`[name="${k}"]`);
      if (!el) continue;
      if (el.type === 'checkbox') el.checked = Boolean(v); else el.value = String(v);
    }
    for (const [k, v] of Object.entries(DEFAULT_PRICES)) {
      const el = root.querySelector(`[name="price_${k}"]`);
      if (el) el.value = String(v);
    }
    pinned = false;
    run();
  });
  q('[data-download]')?.addEventListener('click', (e) => {
    e.preventDefault();
    if (!current) return;
    const blob = new Blob([JSON.stringify(current, null, 2)], { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `requalification-certificate-v${VERSION}-${current.digest.slice(0, 12)}.json`;
    a.click();
    URL.revokeObjectURL(a.href);
  });

  const checkArea = document.querySelector('[data-bench-verify]');
  checkArea?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const out = checkArea.querySelector('[data-verify-result]');
    let parsed;
    try { parsed = JSON.parse(checkArea.querySelector('textarea').value); }
    catch (err) { out.textContent = `Not JSON: ${err.message}`; out.className = 'bench-verdict bad'; return; }
    const report = await verify(parsed);
    out.textContent = report.ok
      ? 'Accepted. Every field recomputes from the inputs the certificate binds, and the digest covers that payload.'
      : `Rejected. ${report.problems.join(' / ')}`;
    out.className = report.ok ? 'bench-verdict ok' : 'bench-verdict bad';
  });

  readHash();
  run();
}
