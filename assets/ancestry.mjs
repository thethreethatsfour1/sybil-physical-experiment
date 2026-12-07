/**
 * Ancestry — DOM only. Every number on the page comes from ancestry-model.mjs.
 * No network, no storage, no dependencies.
 */
import {
  DEFAULT_INPUT, PRESETS, PRESET_LABELS, evaluate, certify, verify, canonicalise
} from './ancestry-model.mjs';

const root = document.querySelector('[data-ancestry]');
if (root) {
  const el = (sel) => root.querySelector(sel);
  const ledger = el('[data-ledger]');
  const verdict = el('[data-verdict]');
  const pairs = el('[data-pairs]');
  const controls = el('[data-controls]');
  const certBox = el('[data-certificate]');
  const certStatus = el('[data-cert-status]');
  const status = el('[data-status]');
  const presetBar = el('[data-presets]');

  let input = structuredClone(DEFAULT_INPUT);
  let nextForkIndex = 1;

  const say = (text) => { if (status) status.textContent = text; };

  /** Sources that at least one edge loads, plus every declared source. */
  const liveSources = () => input.sources;

  function applyPreset(name) {
    input = structuredClone(DEFAULT_INPUT);
    input.edges = input.edges.map((e) => ({ ...e, loadings: { ...PRESETS[name][e.id] } }));
    if (name === 'renamed') { input.edges[0].serial = 'R7'; input.edges[1].serial = 'R8'; }
    nextForkIndex = 1;
    render();
    say(`${PRESET_LABELS[name]}.`);
  }

  /**
   * Fork a calibration source. Every edge after the first that loads it is
   * moved onto a freshly drawn source of the same magnitude. This is the only
   * act on the page that can create independence, which is the claim the page
   * asks you to try to break.
   */
  function forkSource(sourceId) {
    const loaders = input.edges.filter((e) => Number(e.loadings?.[sourceId] ?? 0) !== 0);
    if (loaders.length < 2) { say(`${sourceId} is loaded by fewer than two comparisons, so there is nothing to fork.`); return; }
    loaders.slice(1).forEach((edge) => {
      const newId = `${sourceId}f${nextForkIndex}`;
      nextForkIndex += 1;
      input.sources.push({ id: newId, label: `Independently drawn replacement for ${sourceId}` });
      edge.loadings[newId] = edge.loadings[sourceId];
      delete edge.loadings[sourceId];
    });
    render();
    say(`${sourceId} forked. ${loaders.length - 1} comparison(s) now draw their own correction.`);
  }

  /** Merge every forked descendant of a source back onto it. */
  function mergeSource(sourceId) {
    let moved = 0;
    input.edges.forEach((edge) => {
      Object.keys(edge.loadings).forEach((id) => {
        if (id.startsWith(`${sourceId}f`)) {
          edge.loadings[sourceId] = (edge.loadings[sourceId] ?? 0) + edge.loadings[id];
          delete edge.loadings[id];
          moved += 1;
        }
      });
    });
    input.sources = input.sources.filter((s) => !s.id.startsWith(`${sourceId}f`));
    if (!moved) { say(`${sourceId} has no forked descendants to merge.`); return; }
    render();
    say(`${moved} forked correction(s) merged back onto ${sourceId}. Watch the independence verdict.`);
  }

  function setLoading(edgeId, sourceId, value) {
    const edge = input.edges.find((e) => e.id === edgeId);
    if (!edge) return;
    if (value === 0) delete edge.loadings[sourceId];
    else edge.loadings[sourceId] = value;
    render();
  }

  function renderLedger(result) {
    const sources = liveSources();
    const head = ['<tr><th scope="col">Comparison</th><th scope="col">Reference serial</th>']
      .concat(sources.map((s) => {
        const loaders = input.edges.filter((e) => Number(e.loadings?.[s.id] ?? 0) !== 0).length;
        const forked = input.edges.some((e) => Object.keys(e.loadings).some((id) => id.startsWith(`${s.id}f`)));
        return `<th scope="col" class="${loaders > 1 ? 'anc-shared-col' : ''}">
          <span class="anc-src" title="${s.label.replace(/"/g, '&quot;')}">${s.id}</span>
          <span class="anc-colacts">
            <button type="button" data-fork="${s.id}" ${loaders > 1 ? '' : 'disabled'} title="Draw a separate correction for every comparison after the first">fork</button>
            ${forked ? `<button type="button" data-merge="${s.id}" title="Put the forked corrections back">merge</button>` : ''}
          </span>
          <span class="anc-colnote">${loaders > 1 ? `shared by ${loaders}` : loaders === 1 ? 'one comparison' : 'unused'}</span>
        </th>`;
      }))
      .concat(['</tr>']).join('');

    const body = input.edges.map((e) => {
      const cells = sources.map((s) => {
        const v = Number(e.loadings?.[s.id] ?? 0);
        const shared = input.edges.filter((x) => Number(x.loadings?.[s.id] ?? 0) !== 0).length > 1;
        return `<td class="${v !== 0 && shared ? 'anc-shared-cell' : ''}">
          <input type="number" step="1" value="${v}" aria-label="loading of ${s.id} into ${e.id}"
                 data-edge="${e.id}" data-source="${s.id}">
        </td>`;
      }).join('');
      return `<tr><th scope="row">${e.id}<span class="anc-edgelabel">${e.label ?? ''}</span></th>
        <td><input type="text" size="4" value="${e.serial ?? e.id}" aria-label="serial of ${e.id}" data-serial="${e.id}"></td>
        ${cells}</tr>`;
    }).join('');

    ledger.innerHTML = `<table class="anc-ledger"><thead>${head}</thead><tbody>${body}</tbody></table>`;
  }

  function renderPairs(result) {
    pairs.innerHTML = result.pairs.map((p) => {
      const shared = p.sharedSources.length
        ? `shares ${p.sharedSources.map((s) => `<code>${s.id}</code> (product ${s.product > 0 ? '+' : ''}${s.product})`).join(', ')}`
        : 'shares no calibration source';
      const tag = p.independent && !p.cancelling
        ? '<span class="anc-ok">independent</span>'
        : p.cancelling
          ? '<span class="anc-bad">not independent — the shared products cancel to zero covariance</span>'
          : '<span class="anc-bad">not independent</span>';
      return `<li><strong>${p.pair.join(' vs ')}</strong> — ${tag}. Covariance ${p.covariance > 0 ? '+' : ''}${p.covariance} ${result.units}²; ${shared}.</li>`;
    }).join('');
  }

  function renderControls(result) {
    controls.innerHTML = `<table class="anc-controls">
      <thead><tr><th scope="col">Conventional route to an independence claim</th><th scope="col">What it reads</th><th scope="col">Verdict</th></tr></thead>
      <tbody>${result.controls.map((c) => {
        const caught = c.passes && !result.allIndependent;
        return `<tr class="${caught ? 'anc-caught' : ''}">
          <th scope="row">${c.name}<span class="anc-claim">${c.claim}</span></th>
          <td>${c.reading}</td>
          <td>${c.passes ? 'clears it' : 'stops it'}${caught ? ' <span class="anc-bad">— wrongly</span>' : ''}</td>
        </tr>`;
      }).join('')}</tbody></table>`;
  }

  async function renderCertificate(result) {
    const cert = await certify(input);
    certBox.value = JSON.stringify(cert, null, 2);
    certBox.dataset.digest = cert.digest;
    certStatus.textContent = `Digest ${cert.digest.slice(0, 16)}… over ${canonicalise({ ...cert, digest: undefined }).length} canonical bytes. Integrity against accidental change, not authenticity.`;
  }

  /**
   * The ledger is rebuilt with innerHTML on every move, which destroys the
   * focused element. A keyboard user would lose their place after every fork.
   * Record where focus was, restore the equivalent control afterwards, and
   * fall back to the column's merge button when a fork button has become
   * disabled by its own success.
   */
  function focusKey() {
    const a = document.activeElement;
    if (!a || !root.contains(a)) return null;
    if (a.dataset?.fork) return { kind: 'col', id: a.dataset.fork };
    if (a.dataset?.merge) return { kind: 'col', id: a.dataset.merge };
    if (a.dataset?.edge && a.dataset?.source) return { kind: 'cell', edge: a.dataset.edge, source: a.dataset.source };
    if (a.dataset?.serial) return { kind: 'serial', edge: a.dataset.serial };
    if (a.dataset?.preset) return { kind: 'preset', name: a.dataset.preset };
    return null;
  }

  function restoreFocus(key) {
    if (!key) return;
    const pick = () => {
      if (key.kind === 'col') {
        const fork = root.querySelector(`[data-fork="${key.id}"]`);
        if (fork && !fork.disabled) return fork;
        return root.querySelector(`[data-merge="${key.id}"]`) ?? fork;
      }
      if (key.kind === 'cell') return root.querySelector(`[data-edge="${key.edge}"][data-source="${key.source}"]`);
      if (key.kind === 'serial') return root.querySelector(`[data-serial="${key.edge}"]`);
      if (key.kind === 'preset') return root.querySelector(`[data-preset="${key.name}"]`);
      return null;
    };
    const target = pick();
    if (target && !target.disabled) target.focus();
  }

  function render() {
    const keptFocus = focusKey();
    const result = evaluate(input);
    renderLedger(result);
    renderPairs(result);
    renderControls(result);
    const misled = result.controlsThatWouldHavePassed.length;
    verdict.innerHTML = result.allIndependent
      ? `<span class="anc-ok">Every comparison pair here is genuinely independent.</span> Combined variance ${result.sumVariance} ${result.units}².`
      : `<span class="anc-bad">These comparisons are not independent evidence of each other.</span>
         Combined variance is ${result.sumVariance} ${result.units}², not the ${result.diagonalOnlySumVariance} ${result.units}² a diagonal-only calculation reports.
         ${misled} of ${result.controls.length} conventional routes to an independence claim would have cleared it anyway.`;
    renderCertificate(result);
    root.dataset.state = result.allIndependent ? 'independent' : 'coupled';
    restoreFocus(keptFocus);
  }

  root.addEventListener('click', (event) => {
    const fork = event.target.closest('[data-fork]');
    if (fork) { forkSource(fork.dataset.fork); return; }
    const merge = event.target.closest('[data-merge]');
    if (merge) { mergeSource(merge.dataset.merge); return; }
    const preset = event.target.closest('[data-preset]');
    if (preset) { applyPreset(preset.dataset.preset); return; }
  });

  root.addEventListener('change', (event) => {
    const cell = event.target.closest('[data-edge][data-source]');
    if (cell) { setLoading(cell.dataset.edge, cell.dataset.source, Number(cell.value) || 0); return; }
    const serial = event.target.closest('[data-serial]');
    if (serial) {
      const edge = input.edges.find((e) => e.id === serial.dataset.serial);
      if (edge) edge.serial = serial.value;
      const before = evaluate(input).allIndependent;
      render();
      say(`Serial renamed to ${serial.value}. The independence verdict is ${before === evaluate(input).allIndependent ? 'unchanged — a serial number is not a calibration source' : 'changed'}.`);
      return;
    }
    const target = event.target.closest('[data-target]');
    if (target) { input.target = Number(target.value) || 0; render(); return; }
  });

  el('[data-verify]')?.addEventListener('click', async () => {
    let parsed;
    try { parsed = JSON.parse(certBox.value); }
    catch (error) { certStatus.textContent = `Not valid JSON: ${error.message}`; return; }
    const result = await verify(parsed);
    certStatus.textContent = result.ok
      ? 'Accepted. The independence verdict follows from the loadings the certificate declares, and the digest covers them.'
      : `Rejected. ${result.problems.join(' · ')}`;
  });

  el('[data-tamper]')?.addEventListener('click', async () => {
    let parsed;
    try { parsed = JSON.parse(certBox.value); } catch { return; }
    const coupled = parsed.coupledPairs ?? [];
    if (!coupled.length) {
      certStatus.textContent = 'Nothing to overclaim: this certificate already reports every pair as independent. Merge a correction back first.';
      return;
    }
    parsed.independentPairs = [...(parsed.independentPairs ?? []), ...coupled];
    parsed.coupledPairs = [];
    certBox.value = JSON.stringify(parsed, null, 2);
    certStatus.textContent = 'Independence claim widened to cover the coupled pairs, digest left alone. Now press Verify.';
  });

  if (presetBar) {
    presetBar.innerHTML = Object.keys(PRESETS)
      .map((name) => `<button type="button" data-preset="${name}">${PRESET_LABELS[name]}</button>`)
      .join('');
  }

  render();
}
