import assert from 'node:assert/strict';
import { fixture, parse, solve } from '../assets/question-solver.mjs';

// Independent oracle: budget feasibility over row arrays, and projected strings for fixed plans.
function oracle({ outcomes, tests }) {
  const rows = outcomes.map((_, index) => index);
  function feasible(group, budget) {
    if (group.length < 2) return true;
    return tests.some(({ cost }, column) => {
      if (cost > budget) return false;
      const parts = [0, 1].map(bit => group.filter(i => outcomes[i][column] === bit));
      return parts.every(part => part.length && feasible(part, budget - cost));
    });
  }
  let fixed = Infinity;
  const expectedMemo = new Map();
  function expected(group) {
    if (group.length < 2) return 0;
    const key = group.join(',');
    if (expectedMemo.has(key)) return expectedMemo.get(key);
    let best = Infinity;
    for (let column = 0; column < tests.length; column++) {
      const parts = [0, 1].map(bit => group.filter(i => outcomes[i][column] === bit));
      if (parts.some(part => !part.length)) continue;
      const cost = tests[column].cost
        + parts.reduce((sum, part) => sum + part.length / group.length * expected(part), 0);
      best = Math.min(best, cost);
    }
    expectedMemo.set(key, best);
    return best;
  }
  function enumerate(columns, next, spent) {
    if (spent >= fixed) return;
    if (new Set(outcomes.map(row => columns.map(i => row[i]).join(''))).size === rows.length) {
      fixed = spent;
      return;
    }
    for (let i = next; i < tests.length; i++) enumerate([...columns, i], i + 1, spent + tests[i].cost);
  }
  enumerate([], 0, 0);
  if (!Number.isFinite(fixed)) return null;
  let adaptive = 0;
  while (!feasible(rows, adaptive)) adaptive++;
  return [adaptive, fixed, expected(rows)];
}

function check(model, expected = oracle(model)) {
  const result = solve(model);
  if (expected === null) {
    assert(result.indistinguishable.length);
    return;
  }
  assert.deepEqual([result.adaptive.cost, result.fixed.cost], expected.slice(0, 2));
  assert(Math.abs(result.expected.cost - expected[2]) < 1e-9);
  assert(result.adaptive.cost <= result.fixed.cost);
  assert.equal(new Set(model.outcomes.map(row => result.fixed.tests.map(i => row[i]).join(''))).size, model.names.length);
  assert.equal(result.fixed.tests.reduce((sum, i) => sum + model.tests[i].cost, 0), result.fixed.cost);
  const spent = model.outcomes.map((row, i) => {
    let node = result.adaptive;
    let cost = 0;
    while (node.children) {
      cost += model.tests[node.test].cost;
      node = node.children[row[node.test]];
    }
    assert.equal(node.state, 1 << i);
    return cost;
  });
  assert.equal(Math.max(...spent), result.adaptive.cost);
}

let exhaustive = 0;
for (let size = 2; size <= 4; size++) {
  for (let matrix = 0; matrix < 2 ** (size * 3); matrix++) {
    const names = Array.from({ length: size }, (_, i) => 'row ' + i);
    const outcomes = names.map((_, i) => [0, 1, 2].map(j => matrix >> (3 * i + j) & 1));
    for (const weights of [[1, 1, 1], [1, 3, 5]]) {
      check({ names, outcomes, tests: weights.map(cost => ({ cost })) });
      exhaustive++;
    }
  }
}
const headline = parse(fixture());
const answer = oracle(headline);
assert.deepEqual(answer, [4, 15, 4]);
check(headline, answer);
for (let column = 0; column < 15; column++) {
  const projected = headline.outcomes.map(row => row.filter((_, i) => i !== column).join(''));
  assert(new Set(projected).size < 16);
}
console.log(exhaustive + ' exhaustive matrix/cost cases plus the 16-explanation fixture passed.');
