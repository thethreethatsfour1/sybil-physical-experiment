// Requalification bench — the whole model, in one file, with no dependencies.
// Runs identically in a browser and in node. The page imports it; so does code/verify_bench.mjs.
//
// It is NOT new. It composes three conventional things:
//   * GUM shared-input (correlated) uncertainty propagation       — BIPM JCGM 100
//   * decision-dependent information discovery                    — Mgmt. Sci. 2021.00160
//   * adjustable robust optimisation with endogenous uncertainty   — arXiv:2007.00247
// The free part is the access, not the method. See the page for the prior-art table.

export const SCHEMA = 'sybil.bench.requalification';
export const VERSION = 2;

export const STEPS = ['fork', 'measureB', 'signB', 'signA', 'package', 'audit'];

export const STEP_LABELS = {
  fork: 'Fork the reference (new, independently traceable source for B)',
  measureB: 'Re-measure B against the new source',
  signB: "Obtain B owner's custody / acceptance endorsement",
  signA: "Obtain A owner's endorsement after the handoff",
  package: 'Buy the outside laboratory package (does everything, excludes everything else)',
  audit: 'Commission a paperwork audit',
};

export const DEFAULT_INPUT = {
  revision: true,          // the B reference was revised or re-issued
  handoff: true,           // A's custody/ownership transferred
  independence: true,      // policy requires independent confirmation (disjoint declared sources)
  serialRename: false,     // serials changed with no genuine source fork
  signal: 8,               // declared decision margin between release and rework
  loading: 2,              // shared correction loading on both readings
  varA: 5,                 // marginal variance of reading A
  varB: 5,                 // marginal variance of reading B
};

export const DEFAULT_PRICES = { fork: 5, measureB: 2, signB: 3, signA: 2, package: 16, audit: 4 };

const SIGNS = [-1, 1];
const WORLDS = SIGNS.flatMap((action) =>
  SIGNS.flatMap((shared) =>
    SIGNS.flatMap((fresh) => SIGNS.flatMap((a) => SIGNS.map((b) => ({ action, shared, fresh, a, b }))))));

export function allPlans() {
  return STEPS.reduce((sets, key) => [...sets, ...sets.map((s) => [...s, key])], [[]]);
}

/** One candidate plan, fully evaluated. Pure; same inputs give the same bytes for ever. */
export function evaluatePlan(input, steps, prices = DEFAULT_PRICES) {
  const { revision, handoff, independence, serialRename, signal, loading, varA, varB } = input;
  const has = (k) => steps.includes(k);
  const external = has('package');
  const fork = has('fork');
  const repeat = has('measureB');

  const plannedSourceB = fork || external ? 'new source' : 'original source';
  // Which historical readings survive the change.
  const evidenceA = external || !handoff || has('signA');
  const evidenceB = external || ((!fork || repeat) && ((!revision && !fork) || has('signB')));
  // What the declared source ancestry ACTUALLY becomes. Renaming a serial changes nothing here.
  const observedSourceB = external || (fork && repeat) ? 'new source' : 'original source';
  const sourceIndependent = observedSourceB === 'new source';

  const obligations = [
    ...(!evidenceA ? ['A owner endorsement is missing'] : []),
    ...(!evidenceB ? ['B custody / measurement acceptance is missing'] : []),
    ...(independence && !sourceIndependent ? ['independent confirmation is required and not met'] : []),
  ];

  const covariance = sourceIndependent ? 0 : loading * loading;
  const varianceDiff = varA + varB - 2 * covariance;

  // Does the contrast still separate release from rework at the declared margin?
  const partitions = new Map();
  for (const w of WORLDS) {
    const observed = signal * w.action
      + (sourceIndependent ? loading * (w.shared - w.fresh) : 0)
      + w.a - w.b;
    const token = !evidenceA || !evidenceB ? 'unavailable' : String(observed);
    const prev = partitions.get(token) ?? [];
    partitions.set(token, [...new Set([...prev, w.action === 1 ? 'release' : 'rework'])]);
  }
  const decisionMap = [...partitions.entries()]
    .map(([observation, actions]) => ({ observation, actions: [...actions].sort() }))
    .sort((x, y) => x.observation.localeCompare(y.observation));
  const aliased = decisionMap.filter((row) => row.actions.length > 1).map((row) => row.observation);

  const feasible = (!repeat || fork) && (!external || steps.length === 1);
  const ready = feasible && obligations.length === 0 && aliased.length === 0;

  return {
    steps: [...steps].sort(),
    cost: steps.reduce((n, k) => n + (prices[k] ?? 0), 0),
    feasible,
    ready,
    serials: ['R1', serialRename ? 'R9' : 'R2'],
    custody: { A: 'Lab A', B: external ? 'Outside laboratory' : 'Lab B' },
    owners: { A: handoff ? 'new A owner' : 'A owner', B: 'B owner' },
    plannedSourceB,
    observedSourceB,
    sourceIndependent,
    admissible: { A: evidenceA, B: evidenceB },
    obligations,
    covariance,
    varianceDiff,
    decisionMap,
    aliased,
  };
}

/**
 * The matched conventional encoding: the same finite problem flattened to ordinary
 * Boolean feasibility constraints, with no uncertainty model at all. This is the
 * page's own prior-art control. Where it AGREES, the extra machinery earned nothing.
 */
export function matchedEncoding(input, steps) {
  const has = (k) => steps.includes(k);
  if (has('package')) return steps.length === 1;
  return (!has('measureB') || has('fork'))
    && (!has('fork') || has('measureB'))
    && (!(input.revision || has('fork')) || has('signB'))
    && (!input.handoff || has('signA'))
    && (!input.independence || has('fork'));
}

function canonical(value) {
  if (Array.isArray(value)) return `[${value.map(canonical).join(',')}]`;
  if (value && typeof value === 'object') {
    return `{${Object.keys(value).sort().map((k) => `${JSON.stringify(k)}:${canonical(value[k])}`).join(',')}}`;
  }
  return JSON.stringify(value ?? null);
}
export { canonical as canonicalise };

/** Everything the page shows, and everything the certificate binds. */
export function solve(input = DEFAULT_INPUT, prices = DEFAULT_PRICES) {
  const plans = allPlans().map((steps) => evaluatePlan(input, steps, prices));
  const ready = plans.filter((p) => p.ready)
    .sort((a, b) => a.cost - b.cost || a.steps.join().localeCompare(b.steps.join()));
  const optimum = ready[0] ?? null;
  const doNothing = plans.find((p) => p.steps.length === 0);
  const outside = plans.find((p) => p.steps.length === 1 && p.steps[0] === 'package');

  // The control: does the uncertainty-free Boolean encoding give the same answer?
  const disagreements = plans
    .filter((p) => p.ready !== matchedEncoding(input, p.steps))
    .map((p) => ({
      steps: p.steps,
      bench: p.ready,
      matched: matchedEncoding(input, p.steps),
      reason: p.aliased.length ? 'the contrast no longer separates the two actions' : 'feasibility or obligations',
    }));
  const matchedReady = plans.filter((p) => matchedEncoding(input, p.steps));
  const matchedCheapest = matchedReady.length
    ? Math.min(...matchedReady.map((p) => p.cost)) : null;

  return {
    schema: SCHEMA,
    version: VERSION,
    input: { ...input },
    prices: { ...prices },
    planCount: plans.length,
    readyCount: ready.length,
    optimum,
    doNothing,
    outsidePackage: outside,
    savingVsOutside: optimum && outside ? outside.cost - optimum.cost : null,
    control: {
      name: 'matched conventional Boolean encoding (no uncertainty model)',
      agreesOn: plans.length - disagreements.length,
      of: plans.length,
      cheapestCost: matchedCheapest,
      sameCheapestCost: matchedCheapest !== null && optimum ? matchedCheapest === optimum.cost : null,
      disagreements,
    },
    plans: plans.map((p) => ({ steps: p.steps, cost: p.cost, ready: p.ready, feasible: p.feasible, obligations: p.obligations })),
  };
}

async function sha256Hex(text) {
  if (typeof globalThis.crypto?.subtle?.digest === 'function') {
    const bytes = new TextEncoder().encode(text);
    const digest = await globalThis.crypto.subtle.digest('SHA-256', bytes);
    return [...new Uint8Array(digest)].map((b) => b.toString(16).padStart(2, '0')).join('');
  }
  const { createHash } = await import('node:crypto');
  return createHash('sha256').update(text, 'utf8').digest('hex');
}

/** A certificate is the result plus a digest over the canonical payload. */
export async function certify(result) {
  const payload = { ...result };
  delete payload.digest;
  return { ...payload, digest: await sha256Hex(canonical(payload)) };
}

/**
 * Recompute the whole certificate from its own bound inputs and compare every field.
 * The digest alone is integrity against accidental change, never authenticity:
 * anyone can recompute a digest over a rewritten payload, which is why this
 * recomputes the RESULT and does not merely re-hash what it was handed.
 */
export async function verify(certificate) {
  const problems = [];
  if (certificate?.schema !== SCHEMA) problems.push(`unknown schema: ${certificate?.schema}`);
  if (certificate?.version !== VERSION) problems.push(`unsupported version: ${certificate?.version}`);
  if (problems.length) return { ok: false, problems, recomputed: null };

  const recomputed = await certify(solve(certificate.input, certificate.prices));
  const left = { ...certificate }; delete left.digest;
  const right = { ...recomputed }; delete right.digest;
  const payloadMatches = canonical(left) === canonical(right);
  if (!payloadMatches) problems.push('payload does not match a recomputation from its own bound inputs');
  // Stale and recomputed digests are different faults and are reported as such.
  const selfDigest = await sha256Hex(canonical(left));
  if (certificate.digest !== selfDigest) problems.push('stale digest: it does not even cover the payload it travels with');
  else if (!payloadMatches) problems.push('digest was recomputed over the altered payload, so it attests nothing');
  return { ok: problems.length === 0, problems, recomputed };
}
