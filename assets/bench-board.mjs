// The board — the page's primary surface.
//
// Not a form that computes an answer: the whole purchasable lattice, drawn at once,
// walked one purchase at a time. 6 interventions = 64 plans = 64 cells, 192 cover
// edges. The model underneath is unchanged (bench-model.mjs); this file is the
// INTERFACE, and three measurements decided its shape rather than taste:
//
//   1. 38 of the 192 purchases DESTROY a standing the visitor already had.
//      A next-step recommendation therefore cannot be trusted and is not offered;
//      every purchase from where you stand is priced AND labelled with what it costs
//      you. (measured over the lattice: question 1 of the design instrument)
//   2. 52 of the 61 non-defensible plans have NO single purchase that reaches
//      defensible. So the board shows distance, and refuses to invent a next step.
//   3. The standing pair has THREE reachable cells, not four: over 319,488 plan
//      evaluations across 4,992 inputs, "evidence lost but contrast still separates"
//      occurred 0 times. A 2x2 quadrant surface would draw an empty quadrant that can
//      never be occupied, so the standing is a three-rung LADDER. — measured by exhaustive sweep.
//
// Colour is never the only carrier: every cell's rung is in its accessible name and
// its text badge. No animation; a repaint is the whole feedback channel.

import { allPlans, evaluatePlan, STEPS, STEP_LABELS } from './bench-model.mjs';

export const RUNGS = [
  { id: 0, badge: '·', name: 'not buildable, or your evidence is gone' },
  { id: 1, badge: '~', name: 'evidence carries, but the contrast cannot separate release from rework' },
  { id: 2, badge: '#', name: 'defensible' },
];

export const planKey = (steps) => [...steps].sort().join('+');

export function rungOf(p) {
  if (!p.feasible) return 0;
  const carries = p.admissible.A && p.admissible.B;
  if (!carries || p.obligations.length) return 0;
  if (p.aliased.length) return 1;
  return 2;
}

/** Every cell of the board, evaluated, ranked by how many purchases it contains. */
export function board(input, prices) {
  return allPlans().map((steps) => {
    const p = evaluatePlan(input, steps, prices);
    return {
      key: planKey(steps), steps: p.steps, rank: p.steps.length, cost: p.cost,
      rung: rungOf(p), obligations: p.obligations, aliased: p.aliased,
      admissible: p.admissible, feasible: p.feasible,
    };
  });
}

/** Hamming distance in purchases to the nearest defensible plan. null if there is none. */
export function distanceToDefensible(cells, fromKey) {
  const me = cells.find((c) => c.key === fromKey);
  if (!me) return null;
  const mine = new Set(me.steps);
  let best = null;
  for (const c of cells) {
    if (c.rung !== 2) continue;
    const theirs = new Set(c.steps);
    let d = 0;
    for (const s of STEPS) if (mine.has(s) !== theirs.has(s)) d += 1;
    if (best === null || d < best) best = d;
  }
  return best;
}

/** The six cover edges out of where you stand, each with what it GAINS and what it COSTS you. */
export function purchasesFrom(cells, fromKey) {
  const me = cells.find((c) => c.key === fromKey);
  if (!me) return [];
  const mine = new Set(me.steps);
  return STEPS.map((buy) => {
    const next = mine.has(buy) ? me.steps.filter((s) => s !== buy) : [...me.steps, buy];
    const to = cells.find((c) => c.key === planKey(next));
    return {
      buy, selling: mine.has(buy), to, delta: to.cost - me.cost,
      worseOff: to.rung < me.rung, betterOff: to.rung > me.rung,
    };
  });
}

/**
 * The cliff. The lowest declared margin at which ANY plan is still defensible, and the
 * lowest at which the plan you are standing on is. This is the page's own sensitivity
 * analysis and it is the reason the margin is a drag handle rather than a typed number.
 */
export function cliff(input, prices, standingKey, maxMargin = 40) {
  const atMargin = (m) => {
    const cells = board({ ...input, signal: m }, prices);
    return {
      any: cells.some((c) => c.rung === 2),
      mine: cells.find((c) => c.key === standingKey)?.rung === 2,
    };
  };
  let anyFloor = null, mineFloor = null;
  for (let m = Math.min(maxMargin, Math.max(0, input.signal)); m >= 0; m -= 1) {
    const r = atMargin(m);
    if (r.any) anyFloor = m; else if (anyFloor !== null) break;
    if (r.mine) mineFloor = m;
  }
  return { anyFloor, mineFloor, at: input.signal };
}

export { STEP_LABELS, STEPS };
