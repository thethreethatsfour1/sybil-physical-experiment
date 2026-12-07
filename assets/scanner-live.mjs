// Homepage live replay. Animates the published row-mean traces from the real
// phone-to-scanner experiment and reports the verdict the published decoder
// recorded for that scan. No decoding happens in the browser; the numbers come
// from assets/traces.json, which code/verify_traces.py re-derives from the CSVs.
const root = document.querySelector('[data-scanner-live]');
if (root) {
  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const fmt = n => (Math.round(n * 100) / 100).toFixed(2);

  root.innerHTML = `
    <div class="sl-head">
      <p class="eyebrow">Live replay · real captured data</p>
      <h2 class="sl-title">Watch a phone screen send a byte to a flatbed scanner</h2>
      <p class="sl-sub">Pick a scan: the head sweeps the glass once and records how bright the
        phone screen was at every line. Real recorded values from Mat's scanner, not a simulation.
        <strong>Three of the seven are controls, where nothing was being sent.</strong></p>
    </div>
    <div class="sl-chips" role="group" aria-label="Choose a scan to replay"></div>
    <div class="sl-stage">
      <canvas class="sl-canvas" width="900" height="300" role="img" aria-label="Brightness recorded across one scan"></canvas>
      <div class="sl-readout">
        <div class="sl-meter" aria-hidden="true"><span class="sl-fill"></span><span class="sl-floor"></span></div>
        <p class="sl-contrast">—</p>
        <p class="sl-verdict" role="status" aria-live="polite">Choose a scan above.</p>
        <p class="sl-why"></p>
      </div>
    </div>
    <p class="sl-foot"></p>`;

  const chipBox = root.querySelector('.sl-chips');
  const cv = root.querySelector('.sl-canvas');
  const ctx = cv.getContext('2d');
  const fill = root.querySelector('.sl-fill');
  const contrastEl = root.querySelector('.sl-contrast');
  const verdictEl = root.querySelector('.sl-verdict');
  const whyEl = root.querySelector('.sl-why');
  const footEl = root.querySelector('.sl-foot');
  const ink = '#172521', line = '#c6cec2', accent = '#205843', warn = '#8c3a1d';

  let raf = 0, data = null;

  function frame(scan, upto) {
    const W = cv.width, H = cv.height, pad = 26;
    ctx.clearRect(0, 0, W, H);
    // glass
    ctx.fillStyle = '#eef1e8'; ctx.fillRect(0, 0, W, H);
    // floor line at 40 DN above the scan's own minimum
    const t = scan.trace, n = t.length;
    const y = v => H - pad - ((v - 0) / 255) * (H - 2 * pad);
    ctx.strokeStyle = line; ctx.lineWidth = 1;
    [0, 64, 128, 192, 255].forEach(v => {
      ctx.beginPath(); ctx.moveTo(pad, y(v)); ctx.lineTo(W - pad, y(v)); ctx.stroke();
    });
    ctx.fillStyle = '#46564f'; ctx.font = '12px ui-monospace, monospace';
    ctx.fillText('255 DN', 4, y(255) - 6); ctx.fillText('0', 4, y(0) + 14);
    // trace up to the head
    const x = i => pad + (i / (n - 1)) * (W - 2 * pad);
    ctx.strokeStyle = scan.kind === 'control' ? warn : accent;
    ctx.lineWidth = 2; ctx.beginPath();
    const step = Math.max(1, Math.floor(n / 1800));
    for (let i = 0; i <= upto; i += step) {
      const px = x(i), py = y(t[i]);
      if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
    }
    ctx.stroke();
    // the scan head
    if (upto < n - 1) {
      ctx.strokeStyle = ink; ctx.lineWidth = 2; ctx.beginPath();
      ctx.moveTo(x(upto), pad - 10); ctx.lineTo(x(upto), H - pad + 10); ctx.stroke();
      ctx.fillStyle = ink; ctx.fillRect(x(upto) - 5, pad - 16, 10, 7);
    }
    ctx.strokeStyle = line; ctx.strokeRect(0.5, 0.5, W - 1, H - 1);
  }

  function readout(scan, upto, exact) {
    const t = scan.trace.slice(0, upto + 1);
    // Running contrast comes from the whole-DN trace; the final figure is the
    // exact one from the CSV, so the number on screen matches the receipt.
    const c = exact !== undefined ? exact : (t.length ? Math.max(...t) - Math.min(...t) : 0);
    const pct = Math.min(100, (c / 255) * 100);
    fill.style.width = pct + '%';
    fill.style.background = c >= data.floor_dn ? accent : warn;
    contrastEl.innerHTML = `Contrast <strong>${fmt(c)} DN</strong>` +
      `<span> · the decoder throws away any scan under ${data.floor_dn} DN</span>`;
  }

  function finish(scan) {
    readout(scan, scan.trace.length - 1, scan.contrast_dn);
    if (scan.verdict === 'FRAME_LOCKED') {
      const bits = parseInt(scan.byte, 16).toString(2).padStart(8, '0');
      verdictEl.className = 'sl-verdict is-lock';
      verdictEl.innerHTML = `Byte recovered: <strong>${scan.byte}</strong> <span>(${bits})</span>`;
      whyEl.innerHTML = `The decoder was never told what byte to expect. It accepted this one` +
        ` because at least two checksum-valid copies of it agreed inside the same sweep.` +
        ` <a href="proof.html#replay-the-captures">Replay it yourself</a>.`;
    } else {
      verdictEl.className = 'sl-verdict is-null';
      verdictEl.innerHTML = `<strong>NO FRAME</strong> <span>— nothing was being sent, and the decoder said so</span>`;
      whyEl.innerHTML = `Contrast ${fmt(scan.contrast_dn)} DN never reached the ${data.floor_dn} DN floor,` +
        ` so the decoder stopped before it looked for a byte.` +
        ` This is one of the three physical controls. <a href="./#4-the-part-that-matters-the-controls-and-self-falsification">What Sybil got wrong about these</a>.`;
    }
    footEl.innerHTML = `${scan.lines} scan lines · this scan's own receipt says the trimmed data ` +
      `gives the same verdict as the full ${'7016×5100'} image ` +
      `(<a href="evidence/rowmean_equivalence_check.json">equivalence check</a>) · ` +
      `<a href="data/${scan.id}.rowmean.csv">download these exact numbers</a> · ` +
      `<a href="https://github.com/thethreethatsfour1/sybil-physical-experiment/blob/master/code/verify_traces.py">the falsifier for this widget</a>`;
  }

  function play(scan) {
    cancelAnimationFrame(raf);
    root.querySelectorAll('.sl-chips button').forEach(b =>
      b.setAttribute('aria-pressed', String(b.dataset.id === scan.id)));
    verdictEl.className = 'sl-verdict';
    verdictEl.textContent = 'Scanning…';
    whyEl.textContent = '';
    if (reduce) { frame(scan, scan.trace.length - 1); finish(scan); return; }
    const n = scan.trace.length, dur = 2200, t0 = performance.now();
    const tick = now => {
      const p = Math.min(1, (now - t0) / dur);
      const upto = Math.floor(p * (n - 1));
      frame(scan, upto); readout(scan, upto);
      if (p < 1) raf = requestAnimationFrame(tick); else finish(scan);
    };
    raf = requestAnimationFrame(tick);
  }

  fetch('assets/traces.json').then(r => r.json()).then(d => {
    data = d;
    const fl = root.querySelector('.sl-floor');
    fl.style.left = (d.floor_dn / 255 * 100) + '%';
    fl.dataset.label = d.floor_dn + ' DN floor';
    const label = s => s.kind === 'control'
      ? `Control: ${s.plain}`
      : `Sent ${s.byte} · ${s.plain}`;
    d.scans.forEach(s => {
      const b = document.createElement('button');
      b.type = 'button'; b.dataset.id = s.id;
      b.className = 'sl-chip' + (s.kind === 'control' ? ' is-control' : '');
      b.setAttribute('aria-pressed', 'false');
      b.textContent = label(s);
      b.addEventListener('click', () => play(s));
      chipBox.appendChild(b);
    });
    play(d.scans[2]); // 0x7E, the alternating byte: the most legible signal
  }).catch(() => {
    root.innerHTML = '<p class="sl-fallback">The live replay needs JavaScript. ' +
      'The same four captures are plotted at <a href="plots/1_transmissions.png">plots/1_transmissions.png</a>, ' +
      'and the raw numbers are in <a href="https://github.com/thethreethatsfour1/sybil-physical-experiment/tree/master/data">data/</a>.</p>';
  });
}
