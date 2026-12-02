import { fixture, parse, solve } from './question-solver.mjs';

const byId = id => document.getElementById(id);
const matrix = byId('matrix');
const answers = [byId('zero'), byId('one')];
let model;
let path = [];

function element(tag, label, className) {
  const item = document.createElement(tag);
  item.textContent = label;
  if (className) item.className = className;
  return item;
}

function tree(node, prefix) {
  const item = element('li', node.children
    ? prefix + model.tests[node.test].name + ' · cost remaining ≤ ' + node.cost
    : prefix + model.names[Math.log2(node.state)]);
  if (node.children) {
    const branches = element('ul', '', 'tree');
    branches.append(...node.children.map((child, bit) => tree(child, bit + ' · ')));
    item.append(branches);
  }
  return item;
}

function draw() {
  const current = path.at(-1);
  const node = current?.node;
  byId('survivors').replaceChildren(...(node ? model.names.map((name, index) => {
    const alive = Boolean(node.state & (1 << index));
    const label = element('span', name, alive ? 'alive' : 'out');
    label.setAttribute('aria-label', name + (alive ? ', still possible' : ', eliminated'));
    return label;
  }) : []));
  byId('spent').textContent = node
    ? 'Spent ' + current.spent + ' · At most ' + node.cost + ' still to spend'
    : '';
  byId('prompt').textContent = node?.children
    ? 'Run “' + model.tests[node.test].name + '” for ' + model.tests[node.test].cost + '. What did it return?'
    : node ? 'Identified “' + model.names[Math.log2(node.state)] + '”.' : '';
  for (const button of answers) button.disabled = !node?.children;
  byId('back').disabled = path.length < 2;
}

function run() {
  const error = byId('error');
  const witness = byId('witness');
  path = [];
  witness.replaceChildren();
  byId('dirty').hidden = true;
  error.hidden = true;
  try {
    model = parse(matrix.value);
    const { adaptive, expected, fixed, indistinguishable } = solve(model);
    if (indistinguishable) {
      const pairs = indistinguishable.slice(0, 4).map(pair => pair.join(' / '));
      throw new Error('Identification is impossible. These explanations predict identical outcomes: '
        + pairs.join(', ') + (indistinguishable.length > 4 ? ', and more.' : '.'));
    }
    byId('adaptive').textContent = adaptive.cost;
    byId('expected').textContent = expected.cost.toFixed(2).replace(/\.00$/, '');
    byId('fixed').textContent = fixed.cost;
    path.push({ node: adaptive, spent: 0 });
    const fullTree = element('ul', '', 'tree');
    fullTree.append(tree(adaptive, ''));
    const expectedTree = element('ul', '', 'tree');
    expectedTree.append(tree(expected, ''));
    witness.append(
      element('p', 'Buy in advance · ' + fixed.tests.map(i => model.tests[i].name).join(', ')),
      fullTree,
      element('p', 'Uniform-prior expected-cost optimum · ' + expected.cost.toFixed(2)),
      expectedTree,
    );
  } catch (failure) {
    byId('adaptive').textContent = '—';
    byId('expected').textContent = '—';
    byId('fixed').textContent = '—';
    error.textContent = failure.message;
    error.hidden = false;
  }
  draw();
}

answers.forEach((button, bit) => button.addEventListener('click', () => {
  const { node, spent } = path.at(-1);
  path.push({ node: node.children[bit], spent: spent + model.tests[node.test].cost });
  draw();
  if (button.disabled) byId('back').focus();
}));
byId('back').addEventListener('click', () => {
  path.pop();
  draw();
  if (byId('back').disabled) answers[0].focus();
});
matrix.addEventListener('input', () => { byId('dirty').hidden = false; });
byId('run').addEventListener('click', run);
function reset() {
  matrix.value = fixture();
  run();
}
byId('reset').addEventListener('click', reset);
reset();
