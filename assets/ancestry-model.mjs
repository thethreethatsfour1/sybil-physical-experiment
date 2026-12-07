/**
 * Ancestry — which comparison results are genuinely independent?
 *
 * The whole model. No dependencies, no network, no server. Runs in a browser
 * ES module and under plain `node`, so the offline verifier in code/ and the
 * page share one implementation and cannot disagree with each other.
 *
 * Standing model: every calibration SOURCE is a standardised unit-variance
 * draw, independent of the other sources. A comparison EDGE is a measured
 * difference whose error is a signed linear combination of those sources.
 * Two edges are independent exactly when they share no source with a non-zero
 * product of loadings. That is ordinary GUM shared-input propagation; see the
 * prior-art table on the page. Nothing here is claimed as new.
 */

export const SCHEMA = 'sybil.ancestry.independence';
export const VERSION = 1;

/**
 * The default case is the frozen four-arm control from the 2026-12-02 research
 * round (receipt 48 of docs/receipts/2026-12-01_sybil_million_free). Two
 * comparison edges, one shared master correction loaded +2 into both, and one
 * private noise term per edge loaded +1. Units are nm for loadings, nm² for
 * variances, because that round was written against gauge-block transfer.
 */
export const DEFAULT_INPUT = {
  units: 'nm',
  target: 12,
  sources: [
    { id: 'C1', label: 'Master correction, certificate 2024/118' },
    { id: 'C2', label: 'Second master correction, independently drawn' },
    { id: 'N1', label: 'Repeatability of the first comparison' },
    { id: 'N2', label: 'Repeatability of the second comparison' }
  ],
  edges: [
    { id: 'E1', label: 'A vs B, measured at lab 1', serial: 'R1', loadings: { C1: 2, N1: 1 } },
    { id: 'E2', label: 'B vs C, measured at lab 2', serial: 'R2', loadings: { C1: 2, N2: 1 } }
  ],
  // The comparison graph, used ONLY by the connectivity control.
  nodes: ['A', 'B', 'C'],
  links: [['E1', 'A', 'B'], ['E2', 'B', 'C']]
};

/** The four arms the research round froze, as named presets. */
export const PRESETS = {
  shared: { E1: { C1: 2, N1: 1 }, E2: { C1: 2, N2: 1 } },
  fork: { E1: { C1: 2, N1: 1 }, E2: { C2: 2, N2: 1 } },
  renamed: { E1: { C1: 2, N1: 1 }, E2: { C1: 2, N2: 1 } },
  opposite: { E1: { C1: 2, N1: 1 }, E2: { C1: -2, N2: 1 } }
};

export const PRESET_LABELS = {
  shared: 'One master correction feeds both comparisons',
  fork: 'A genuine fork: the second comparison draws its own correction',
  renamed: 'New reference serials, same correction underneath',
  opposite: 'The shared correction enters the second comparison with the opposite sign'
};

const loadingOf = (edge, sourceId) => Number(edge.loadings?.[sourceId] ?? 0);

/** Σ_k L_ik·L_jk over the sources, i.e. the covariance of two edge errors. */
export function covariance(input, a, b) {
  return input.sources.reduce((sum, s) => sum + loadingOf(a, s.id) * loadingOf(b, s.id), 0);
}

/** The sources both edges actually load. This is the whole diagnosis. */
export function sharedSources(input, a, b) {
  return input.sources
    .filter((s) => loadingOf(a, s.id) !== 0 && loadingOf(b, s.id) !== 0)
    .map((s) => ({
      id: s.id,
      label: s.label,
      product: loadingOf(a, s.id) * loadingOf(b, s.id)
    }));
}

/**
 * CONTROL 1 — graph connectivity. "Every reference is reachable from every
 * other through the comparison graph, so the comparison coverage is complete."
 * True in all four frozen arms, which is the point: connectivity is blind to
 * where the corrections came from.
 */
export function connectivityControl(input) {
  const seen = new Set();
  const start = input.nodes?.[0];
  if (start === undefined) return { connected: false, reached: 0, of: 0 };
  const queue = [start];
  seen.add(start);
  while (queue.length) {
    const here = queue.shift();
    for (const [, from, to] of input.links ?? []) {
      const next = from === here ? to : to === here ? from : undefined;
      if (next !== undefined && !seen.has(next)) { seen.add(next); queue.push(next); }
    }
  }
  return { connected: seen.size === input.nodes.length, reached: seen.size, of: input.nodes.length };
}

/**
 * CONTROL 2 — diagonal-only propagation: root-sum-square under an assumption
 * of independence. This is the arithmetic a spreadsheet does when nobody has
 * written the covariance terms down.
 */
export function diagonalOnlyControl(input) {
  const variance = input.edges.reduce(
    (sum, e) => sum + input.sources.reduce((s, src) => s + loadingOf(e, src.id) ** 2, 0),
    0
  );
  return { sumVariance: variance, withinTarget: variance <= input.target };
}

/**
 * CONTROL 3 — serial distinctness: "the two comparisons used different
 * physical references, so they are independent instruments."
 */
export function serialControl(input) {
  const serials = input.edges.map((e) => e.serial ?? e.id);
  return { distinct: new Set(serials).size === serials.length, serials };
}

/** The honest computation: full-matrix moments over the declared loadings. */
export function evaluate(input = DEFAULT_INPUT) {
  const edges = input.edges;
  const pairs = [];
  for (let i = 0; i < edges.length; i += 1) {
    for (let j = i + 1; j < edges.length; j += 1) {
      const cov = covariance(input, edges[i], edges[j]);
      const shared = sharedSources(input, edges[i], edges[j]);
      pairs.push({
        pair: [edges[i].id, edges[j].id],
        covariance: cov,
        independent: cov === 0,
        sharedSources: shared,
        // A pair can share sources and still have zero covariance if the
        // products cancel. That is NOT independence, and it is the trap the
        // variance-target control walks into, so it is reported separately.
        cancelling: cov === 0 && shared.length > 0
      });
    }
  }
  const diagonal = diagonalOnlyControl(input);
  const sumVariance = diagonal.sumVariance + 2 * pairs.reduce((s, p) => s + p.covariance, 0);
  const differenceVariance = edges.length === 2
    ? diagonal.sumVariance - 2 * pairs[0].covariance
    : null;
  const independentPairs = pairs.filter((p) => p.independent && !p.cancelling).map((p) => p.pair);
  const coupledPairs = pairs.filter((p) => !p.independent || p.cancelling).map((p) => p.pair);

  const connectivity = connectivityControl(input);
  const serial = serialControl(input);

  // A control "passes" when it would let a lab assert independence. The page
  // shows these side by side with the honest verdict; where a control passes
  // and the honest verdict says coupled, the control has been caught.
  const controls = [
    {
      id: 'connectivity',
      name: 'Graph connectivity',
      claim: 'Every reference is connected through the comparison graph, so coverage is complete.',
      passes: connectivity.connected,
      reading: `${connectivity.reached} of ${connectivity.of} references reachable`
    },
    {
      id: 'diagonal',
      name: 'Diagonal-only propagation',
      claim: 'Root-sum-square of the stated uncertainties is inside the declared target.',
      passes: diagonal.withinTarget,
      reading: `${diagonal.sumVariance} ${input.units}² against a target of ${input.target}`
    },
    {
      id: 'serials',
      name: 'Distinct reference serials',
      claim: 'The comparisons used physically different references, so they are independent.',
      passes: serial.distinct,
      reading: serial.serials.join(', ')
    },
    {
      id: 'target',
      name: 'Combined variance meets the target',
      claim: 'The full combined variance is inside the declared target, so the result stands.',
      passes: sumVariance <= input.target,
      reading: `${sumVariance} ${input.units}² against a target of ${input.target}`
    }
  ];

  const allIndependent = coupledPairs.length === 0;
  const misleading = controls.filter((c) => c.passes && !allIndependent).map((c) => c.id);

  return {
    schema: SCHEMA,
    version: VERSION,
    units: input.units,
    target: input.target,
    edges: edges.map((e) => ({ id: e.id, serial: e.serial ?? e.id, loadings: { ...e.loadings } })),
    sources: input.sources.map((s) => s.id),
    pairs,
    independentPairs,
    coupledPairs,
    sumVariance,
    diagonalOnlySumVariance: diagonal.sumVariance,
    differenceVariance,
    controls,
    controlsThatWouldHavePassed: misleading,
    allIndependent
  };
}

/** Deterministic key ordering, so a digest is a function of content only. */
function canonical(value) {
  if (Array.isArray(value)) return `[${value.map(canonical).join(',')}]`;
  if (value && typeof value === 'object') {
    return `{${Object.keys(value).sort().map((k) => `${JSON.stringify(k)}:${canonical(value[k])}`).join(',')}}`;
  }
  return JSON.stringify(value) ?? 'null';
}
export { canonical as canonicalise };

/**
 * `sources`, `independentPairs` and `coupledPairs` are SETS: the order a lab
 * happens to list them in carries no meaning, so it must not change a digest.
 * Everything else (the edge rows, the loadings) is order-exact. Both certify()
 * and verify() normalise through here, so a reordered certificate is accepted
 * and an altered one is not.
 */
function normaliseSets(payload) {
  const out = { ...payload };
  if (Array.isArray(out.sources)) out.sources = [...out.sources].sort();
  const sortPairs = (list) => Array.isArray(list)
    ? [...list].map((p) => [...p]).sort((a, b) => canonical(a).localeCompare(canonical(b)))
    : list;
  out.independentPairs = sortPairs(out.independentPairs);
  out.coupledPairs = sortPairs(out.coupledPairs);
  return out;
}
export { normaliseSets };

async function sha256Hex(text) {
  if (typeof globalThis.crypto?.subtle?.digest === 'function') {
    const bytes = new TextEncoder().encode(text);
    const digest = await globalThis.crypto.subtle.digest('SHA-256', bytes);
    return [...new Uint8Array(digest)].map((b) => b.toString(16).padStart(2, '0')).join('');
  }
  const { createHash } = await import('node:crypto');
  return createHash('sha256').update(text, 'utf8').digest('hex');
}

/**
 * A certificate names which comparison edges are genuinely independent under
 * the declared source assignment, and carries a digest over that payload.
 */
export async function certify(input = DEFAULT_INPUT) {
  const result = evaluate(input);
  const payload = {
    schema: SCHEMA,
    version: VERSION,
    units: result.units,
    target: result.target,
    edges: result.edges,
    sources: result.sources,
    independentPairs: result.independentPairs,
    coupledPairs: result.coupledPairs,
    sumVariance: result.sumVariance,
    diagonalOnlySumVariance: result.diagonalOnlySumVariance,
    controlsThatWouldHavePassed: result.controlsThatWouldHavePassed
  };
  const normalised = normaliseSets(payload);
  return { ...normalised, digest: await sha256Hex(canonical(normalised)) };
}

/**
 * Recompute the verdict from the certificate's own declared loadings and
 * compare. The digest is integrity against accidental change, never
 * authenticity: anyone can recompute a digest over a rewritten payload, which
 * is why the payload is re-derived rather than trusted.
 */
export async function verify(certificate) {
  const problems = [];
  if (!certificate || typeof certificate !== 'object') return { ok: false, problems: ['not an object'] };
  if (certificate.schema !== SCHEMA) problems.push(`wrong schema: ${certificate.schema}`);
  if (certificate.version !== VERSION) problems.push(`unsupported version: ${certificate.version}`);
  if (problems.length) return { ok: false, problems };

  const rebuilt = await certify({
    units: certificate.units,
    target: certificate.target,
    sources: (certificate.sources ?? []).map((id) => ({ id, label: id })),
    edges: (certificate.edges ?? []).map((e) => ({ id: e.id, serial: e.serial, loadings: e.loadings })),
    nodes: [],
    links: []
  });

  const strip = (c) => { const copy = normaliseSets(c); delete copy.digest; return copy; };
  // Connectivity is not reconstructible from a certificate, so the rebuilt
  // control list is not compared; everything that depends on the loadings is.
  const compare = (c) => {
    const copy = strip(c);
    delete copy.controlsThatWouldHavePassed;
    return canonical(copy);
  };
  const payloadMatches = compare(certificate) === compare(rebuilt);
  const selfDigest = await sha256Hex(canonical(strip(certificate)));

  if (certificate.digest !== selfDigest) {
    problems.push('stale digest: it does not even cover the payload it travels with');
  } else if (!payloadMatches) {
    problems.push('digest was recomputed over the altered payload, so it attests nothing');
  }
  if (!payloadMatches) {
    problems.push('the independence verdict does not follow from the loadings the certificate declares');
  }
  return { ok: problems.length === 0, problems, rebuilt };
}
