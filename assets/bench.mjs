import {
  solve, certify, verify, STEPS, STEP_LABELS, DEFAULT_INPUT, DEFAULT_PRICES, VERSION,
} from './bench-model.mjs';

const root = document.querySelector('[data-bench]');
if (root) {
  root.removeAttribute('disabled');
  const q = (sel) => root.querySelector(sel);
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

  const money = (n) => (n === null || n === undefined ? '—' : String(n));

  async function run() {
    const result = solve(readInput(), readPrices());
    current = await certify(result);
    const o = result.optimum;

    q('[data-verdict]').textContent = o
      ? `Cheapest valid route back to a decision: ${o.cost} units.`
      : 'No plan on the board gets you back to a defensible decision.';
    q('[data-verdict]').className = o ? 'bench-verdict ok' : 'bench-verdict bad';

    q('[data-plan]').innerHTML = o
      ? o.steps.map((s) => `<li>${STEP_LABELS[s]} <span class="bench-price">${readPrices()[s]}</span></li>`).join('')
        || '<li>Nothing. Your existing evidence already supports the decision.</li>'
      : `<li>Every one of the ${result.planCount} plans fails. ${
        result.plans.filter((p) => p.obligations.length).length} leave an open obligation; the contrast itself aliases the two actions at this margin in ${
        result.plans.filter((p) => p.feasible && !p.obligations.length && !p.ready).length}.</li>`;

    q('[data-compare]').innerHTML = [
      ['Do nothing', money(result.doNothing.cost), result.doNothing.ready ? 'defensible' : result.doNothing.obligations.join('; ') || 'not defensible'],
      ['Outside laboratory package', money(result.outsidePackage.cost), result.outsidePackage.ready ? 'defensible' : 'not defensible'],
      ['Cheapest valid plan', money(o?.cost), o ? 'defensible' : 'none exists'],
    ].map(([k, v, note]) => `<tr><th scope="row">${k}</th><td>${v}</td><td>${note}</td></tr>`).join('');

    const probe = o ?? result.outsidePackage;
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
  }

  root.addEventListener('input', () => { run(); });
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

  run();
}
