#!/usr/bin/env node
/**
 * Offline verifier for an Ancestry independence certificate.
 *
 *   node code/verify_ancestry.mjs <certificate.json>
 *   node code/verify_ancestry.mjs --self-test
 *
 * It recomputes the independence verdict from the loadings the certificate
 * itself declares. A digest that matches a rewritten payload attests nothing,
 * so the payload is re-derived rather than trusted, and a stale digest and a
 * recomputed one are reported as different faults.
 */
import { readFileSync } from 'node:fs';
import { certify, verify, DEFAULT_INPUT, PRESETS, canonicalise } from '../assets/ancestry-model.mjs';

const armInput = (name) => {
  const input = structuredClone(DEFAULT_INPUT);
  input.edges = input.edges.map((e) => ({ ...e, loadings: { ...PRESETS[name][e.id] } }));
  return input;
};

async function selfTest() {
  let failures = 0;
  const check = (name, ok, detail = '') => {
    console.log(`${ok ? 'pass' : 'FAIL'}  ${name}${detail ? ` — ${detail}` : ''}`);
    if (!ok) failures += 1;
  };

  // The frozen four arms of the 2026-12-02 research round (receipt 48).
  const frozen = { shared: [4, 18], fork: [0, 10], renamed: [4, 18], opposite: [-4, 2] };
  for (const [name, [cov, sum]] of Object.entries(frozen)) {
    const cert = await certify(armInput(name));
    const got = cert.sumVariance;
    const pairCov = cert.coupledPairs.length ? 'coupled' : 'independent';
    check(`arm ${name}: combined variance ${sum}`, got === sum, `got ${got}`);
    check(`arm ${name}: diagonal-only still reads 10`, cert.diagonalOnlySumVariance === 10, `got ${cert.diagonalOnlySumVariance}`);
    check(`arm ${name}: ${cov === 0 ? 'independent' : 'coupled'}`, (cov === 0) === (pairCov === 'independent'));
  }

  const valid = await certify(armInput('shared'));
  check('valid certificate accepted', (await verify(valid)).ok);

  const forked = await certify(armInput('fork'));
  check('forked certificate accepted and reports independence', (await verify(forked)).ok && forked.independentPairs.length === 1);

  // MUTANT 1 — overclaim independence, digest untouched (stale).
  {
    const m = structuredClone(valid);
    m.independentPairs = [...m.coupledPairs];
    m.coupledPairs = [];
    const r = await verify(m);
    check('mutant: overclaimed independence with a stale digest rejected', !r.ok);
    check('mutant: stale digest named as its own fault',
      r.problems.some((p) => p.includes('stale digest')), r.problems.join(' | '));
  }

  // MUTANT 2 — the same overclaim with the digest RECOMPUTED over it.
  {
    const m = structuredClone(valid);
    m.independentPairs = [...m.coupledPairs];
    m.coupledPairs = [];
    delete m.digest;
    const { createHash } = await import('node:crypto');
    m.digest = createHash('sha256').update(canonicalise(m), 'utf8').digest('hex');
    const r = await verify(m);
    check('mutant: overclaim with a recomputed digest still rejected', !r.ok);
    check('mutant: recomputation named as a different fault from staleness',
      r.problems.some((p) => p.includes('attests nothing')) && !r.problems.some((p) => p.includes('stale digest')),
      r.problems.join(' | '));
  }

  // MUTANT 3 — rename the reference serials and widen the claim. A serial is
  // not a calibration source, so recomputation must still reject.
  {
    const m = structuredClone(valid);
    m.edges = m.edges.map((e, i) => ({ ...e, serial: `Z${i}` }));
    m.independentPairs = [...m.coupledPairs];
    m.coupledPairs = [];
    delete m.digest;
    const { createHash } = await import('node:crypto');
    m.digest = createHash('sha256').update(canonicalise(m), 'utf8').digest('hex');
    const r = await verify(m);
    check('mutant: renamed serials do not buy an independence claim', !r.ok, r.problems.join(' | '));
  }

  // MUTANT 4 — meet the variance target by flipping the shared sign, then
  // claim independence. Variance inside budget is not independence.
  {
    const m = await certify(armInput('opposite'));
    check('arm opposite: combined variance is inside the target of 12', m.sumVariance <= 12, `got ${m.sumVariance}`);
    check('arm opposite: and is still reported coupled', m.coupledPairs.length === 1);
    const t = structuredClone(m);
    t.independentPairs = [...t.coupledPairs];
    t.coupledPairs = [];
    delete t.digest;
    const { createHash } = await import('node:crypto');
    t.digest = createHash('sha256').update(canonicalise(t), 'utf8').digest('hex');
    check('mutant: meeting the variance target does not certify independence', !(await verify(t)).ok);
  }

  // MUTANT 5 — unsupported version.
  {
    const m = structuredClone(valid);
    m.version = 99;
    const r = await verify(m);
    check('mutant: unsupported version rejected', !r.ok && r.problems.some((p) => p.includes('unsupported version')));
  }

  // NEGATIVE CONTROL — a no-op mutation must be ACCEPTED. A verifier that
  // rejects everything is not a verifier.
  {
    const m = structuredClone(forked);
    m.sources = [...m.sources].reverse();
    const r = await verify(m);
    check('control: reordering the source list is accepted (canonical ordering)', r.ok, r.problems.join(' | '));
  }

  // NEGATIVE CONTROL — a mutant that changes nothing observable must not be
  // counted as a kill. Confirm the overclaim mutants actually had something to
  // overclaim; otherwise they are compliments, not tests.
  check('control: the shared arm really had a coupled pair to overclaim', valid.coupledPairs.length === 1);
  check('control: the forked arm really had none', forked.coupledPairs.length === 0);

  console.log(failures ? `\n${failures} check(s) failed` : '\nall checks passed');
  return failures;
}


const arg = process.argv[2];
if (!arg || arg === '--self-test') {
  process.exit((await selfTest()) ? 1 : 0);
} else {
  const certificate = JSON.parse(readFileSync(arg, 'utf8'));
  const result = await verify(certificate);
  console.log(result.ok ? 'ACCEPTED' : `REJECTED\n  ${result.problems.join('\n  ')}`);
  process.exit(result.ok ? 0 : 1);
}
