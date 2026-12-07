// The separation grid — Scope's primary surface.
//
// Scope's mechanism is SEPARATION: a work package earns its place only if its outcomes
// differ across a pair of worlds that demand DIFFERENT actions. The decision is therefore
// a SET COVER over those pairs. The page used to show the mechanism's output — per-package
// verdict cards — with that structure thrown away, behind a JSON box and a Compile button.
//
// Measured over this page's own shipped example before the grid was designed:
//   * 6 worlds and 3 actions give 12 pairs that must be told apart;
//   * coverage per package is 8, 8, 8, 6, 6, 6, 0, 6 — one package separates NOTHING,
//     and it costs £200,000;
//   * the cheapest set that still separates all 12 pairs costs £900,000 against a
//     £3,400,000 proposal.
// A visitor cannot see any of that in a card. In a grid it is one glance: an empty row is
// money that cannot change a decision, and an uncovered column is a decision you cannot make.

export function mustSeparatePairs(model) {
  const out = [];
  for (let i = 0; i < model.worlds.length; i += 1) {
    for (let j = i + 1; j < model.worlds.length; j += 1) {
      const a = model.worlds[i], b = model.worlds[j];
      if (a.action !== b.action) out.push({ id: `${a.id}/${b.id}`, a: a.id, b: b.id, actions: [a.action, b.action] });
    }
  }
  return out;
}

// The model contract: a package distinguishes two worlds exactly when its declared
// outcomes in them differ. Nothing else about the package matters here.
export const separates = (pkg, pair) => String(pkg.outcomes?.[pair.a]) !== String(pkg.outcomes?.[pair.b]);

export function grid(model) {
  const pairs = mustSeparatePairs(model);
  const rows = model.packages.map((p) => ({
    id: p.id, name: p.name || p.id, cost: Number(p.cost) || 0,
    covers: pairs.filter((pr) => separates(p, pr)).map((pr) => pr.id),
  }));
  return { pairs, rows };
}

/** Exhaustive minimum-cost cover. Scope caps the public solver at 16 packages, so 2^16 is the bound. */
export function minimumCover({ pairs, rows }) {
  const n = rows.length;
  if (n > 16) return null;
  let best = null;
  for (let mask = 0; mask < (1 << n); mask += 1) {
    let cost = 0; const chosen = [];
    for (let i = 0; i < n; i += 1) if (mask & (1 << i)) { cost += rows[i].cost; chosen.push(rows[i]); }
    if (best && cost > best.cost) continue;
    if (!pairs.every((pr) => chosen.some((r) => r.covers.includes(pr.id)))) continue;
    if (!best || cost < best.cost || (cost === best.cost && chosen.length < best.ids.length)) {
      best = { cost, ids: chosen.map((r) => r.id) };
    }
  }
  return best;
}

export function basketState({ pairs, rows }, selected) {
  const chosen = rows.filter((r) => selected.has(r.id));
  const covered = new Set(chosen.flatMap((r) => r.covers));
  return {
    cost: chosen.reduce((s, r) => s + r.cost, 0),
    covered,
    uncovered: pairs.filter((pr) => !covered.has(pr.id)),
    deadInBasket: chosen.filter((r) => r.covers.length === 0),
  };
}
