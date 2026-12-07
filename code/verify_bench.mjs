#!/usr/bin/env node
// Check a Bench requalification certificate without trusting the page that made it.
//   node code/verify_bench.mjs <certificate.json>   exit 0 accept, 1 reject, 2 usage
//   node code/verify_bench.mjs --self-test          valid + 5 mutants; exit 0 iff all behave
//
// It recomputes the whole result from the inputs the certificate binds and compares
// every field. It does not merely re-hash the payload it was handed: a rewritten
// payload with a recomputed digest is self-consistent and still wrong.
import { readFileSync } from 'node:fs';
import { solve, certify, verify, canonicalise, SCHEMA, VERSION } from '../assets/bench-model.mjs';

const args = process.argv.slice(2);

async function selfTest() {
  const valid = await certify(solve());
  const rewrite = (fn) => { const c = JSON.parse(JSON.stringify(valid)); fn(c); return c; };

  const cases = [
    ['valid certificate', valid, true],
    // A rewritten policy input with the digest recomputed over it: self-consistent, wrong answer.
    ['rewritten policy, digest recomputed', await (async () => {
      const c = rewrite((x) => { x.input.independence = false; });
      delete c.digest;
      return certify(c);
    })(), false],
    ['stale digest', rewrite((c) => { c.input.signal = 20; }), false],
    ['two decision-map entries swapped, counts equal', await (async () => {
      const c = rewrite(() => {});
      const map = c.optimum.decisionMap;
      // Pick a pair whose actions actually DIFFER, or the mutant is vacuous and
      // proves nothing: a no-op mutant that "passes" is a compliment, not a test.
      let i = map.findIndex((row, k) => map.slice(k + 1).some((o) => o.actions.join() !== row.actions.join()));
      if (i < 0) throw new Error('control void: no two decision-map rows differ, so this mutant cannot discriminate');
      const j = map.findIndex((o, k) => k > i && o.actions.join() !== map[i].actions.join());
      const a = map[i].actions; map[i].actions = map[j].actions; map[j].actions = a;
      delete c.digest;
      return certify(c);
    })(), false],
    ['decision map reordered', rewrite((c) => { c.optimum.decisionMap.reverse(); }), false],
    ['unsupported version', rewrite((c) => { c.version = VERSION + 99; }), false],
  ];

  let bad = 0;
  for (const [name, cert, expectAccept] of cases) {
    const r = await verify(cert);
    const ok = r.ok === expectAccept;
    if (!ok) bad += 1;
    console.log(`${ok ? 'PASS' : 'FAIL'}  ${expectAccept ? 'accept' : 'reject'}  ${name}${r.ok ? '' : `  [${r.problems.join('; ')}]`}`);
  }
  console.log(`\nschema ${SCHEMA} v${VERSION}; canonical form length ${canonicalise(valid).length}`);
  console.log(bad === 0 ? 'self-test clear' : `self-test FAILED on ${bad} case(s)`);
  return bad === 0 ? 0 : 1;
}

if (args[0] === '--self-test') {
  process.exit(await selfTest());
}
if (args.length !== 1) {
  console.error('usage: node code/verify_bench.mjs <certificate.json> | --self-test');
  process.exit(2);
}
const report = await verify(JSON.parse(readFileSync(args[0], 'utf8')));
if (report.ok) {
  console.log('ACCEPTED — every field recomputes from the inputs this certificate binds.');
  console.log('NOTE the digest is integrity against accidental change, not authenticity.');
  process.exit(0);
}
console.log('REJECTED');
for (const p of report.problems) console.log(`  - ${p}`);
process.exit(1);
