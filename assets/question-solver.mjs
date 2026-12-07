export function parse(input) {
  const [header, ...rows] = input.trim().split(/\r?\n/).map(line => line.split(',').map(cell => cell.trim()));
  const tests = header.slice(1).map(cell => {
    const match = /^([^:]+):([1-9]\d{0,3})$/.exec(cell);
    if (!match) throw new Error('Use test name:cost with integer costs from 1 to 9999.');
    return { name: match[1].trim(), cost: Number(match[2]) };
  });
  const names = rows.map(row => row[0]);
  if (tests.length < 1 || tests.length > 16 || rows.length < 2 || rows.length > 16)
    throw new Error('Use 1–16 tests and 2–16 explanations.');
  for (const labels of [names, tests.map(test => test.name)]) {
    if (labels.some(label => !label) || new Set(labels).size !== labels.length)
      throw new Error('Use distinct, nonempty names.');
  }
  if (rows.some(row => row.length !== header.length || row.slice(1).some(value => !/^[01]$/.test(value))))
    throw new Error('Each explanation needs one 0 or 1 for every test.');
  return { tests, names, outcomes: rows.map(row => row.slice(1).map(Number)) };
}

export function fixture(depth = 4) {
  const nodes = Array.from({ length: 2 ** depth - 1 }, (_, index) => (index + 1).toString(2).slice(1));
  return [
    ['explanation', ...nodes.map(node => (node || 'root') + ':1')].join(','),
    ...Array.from({ length: 2 ** depth }, (_, index) => {
      const leaf = index.toString(2).padStart(depth, '0');
      return [leaf, ...nodes.map(node => Number(leaf.startsWith(node + '1')))].join(',');
    }),
  ].join('\n');
}

export function solve({ tests, names, outcomes }) {
  const all = (1 << names.length) - 1;
  const masks = tests.map((_, column) => outcomes.reduce((mask, row, i) => mask | row[column] << i, 0));
  const signatures = outcomes.map(row => row.reduce((mask, bit, i) => mask | bit << i, 0));
  const pairDifferences = new Set();
  const indistinguishable = [];
  for (let i = 0; i < names.length; i++) {
    for (let j = i + 1; j < names.length; j++) {
      const difference = signatures[i] ^ signatures[j];
      if (difference) pairDifferences.add(difference);
      else indistinguishable.push([names[i], names[j]]);
    }
  }
  if (indistinguishable.length) return { indistinguishable };

  const decisions = new Map();
  function visit(state) {
    if ((state & (state - 1)) === 0) return { state, cost: 0 };
    if (decisions.has(state)) return decisions.get(state);
    let best = { cost: Infinity };
    for (let test = 0; test < tests.length; test++) {
      const yes = state & masks[test];
      const no = state ^ yes;
      if (!yes || !no) continue;
      const children = [visit(no), visit(yes)];
      const cost = tests[test].cost + Math.max(...children.map(child => child.cost));
      if (cost < best.cost) best = { state, cost, test, children };
    }
    decisions.set(state, best);
    return best;
  }

  const expectedDecisions = new Map();
  function visitExpected(state) {
    if ((state & (state - 1)) === 0) return { state, cost: 0 };
    if (expectedDecisions.has(state)) return expectedDecisions.get(state);
    const population = state.toString(2).replaceAll('0', '').length;
    let best = { cost: Infinity };
    for (let test = 0; test < tests.length; test++) {
      const yes = state & masks[test];
      const no = state ^ yes;
      if (!yes || !no) continue;
      const children = [visitExpected(no), visitExpected(yes)];
      const counts = [no, yes].map(part => part.toString(2).replaceAll('0', '').length);
      const cost = tests[test].cost
        + children.reduce((sum, child, index) => sum + child.cost * counts[index] / population, 0);
      if (cost < best.cost) best = { state, cost, test, children };
    }
    expectedDecisions.set(state, best);
    return best;
  }

  let fixed = { cost: Infinity };
  const costs = new Uint32Array(1 << tests.length);
  const differences = [...pairDifferences];
  for (let set = 1; set < costs.length; set++) {
    const lowest = set & -set;
    costs[set] = costs[set ^ lowest] + tests[31 - Math.clz32(lowest)].cost;
    if (costs[set] >= fixed.cost) continue;
    if (differences.every(difference => difference & set)) {
      fixed = { cost: costs[set], tests: tests.flatMap((_, i) => set & (1 << i) ? [i] : []) };
    }
  }

  // The page needs to answer "and what if I ask something else here?" at the visitor's CURRENT
  // position. That is this same recursion and this same memo, so it is exported rather than
  // reimplemented in the view: a probe that remodels its subject measures the probe.
  function alternatives(state) {
    const out = [];
    for (let test = 0; test < tests.length; test++) {
      const yes = state & masks[test];
      const no = state ^ yes;
      if (!yes || !no) continue;
      out.push({ test, name: tests[test].name, cost: tests[test].cost,
        total: tests[test].cost + Math.max(visit(no).cost ?? visit(no), visit(yes).cost ?? visit(yes)) });
    }
    const best = out.reduce((m, o) => Math.min(m, o.total), Infinity);
    return out.map((o) => ({ ...o, penalty: o.total - best })).sort((a, b) => a.penalty - b.penalty || a.name.localeCompare(b.name));
  }

  return { adaptive: visit(all), expected: visitExpected(all), fixed, alternatives };
}
