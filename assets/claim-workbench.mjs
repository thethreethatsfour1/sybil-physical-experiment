const arms = [
  ["static", "Static captures", "Physical", null],
  ["floor", "Contrast floor disabled", "Capture replay", "A28_floor_off"],
  ["lines", "Permuted scan lines", "Surrogate", "A29_line_permuted"],
  ["reverse", "Reversed scan lines", "Surrogate", "A30_reversed"],
  ["blocks", "Permuted symbol blocks", "Surrogate", "A31_symbol_block_permuted"],
  ["random", "Random-bit input", "Simulation", "A32_synthetic_random_bits"],
];

export function audit(physical, study, need, excluded = new Set()) {
  return arms.map(([id, label, tier, key]) => {
    const source = key ? study[key].rows : physical.rows;
    const rows = source.map((row, index) => ({ row, index }))
      .filter(({ row }) => key ? row.need === need : need === 2);
    const searched = rows.filter(({ row }) => row.hypotheses_tried > 0);
    const reached = searched.filter(({ row }) =>
      row.verdict === "FRAME_LOCKED" || row.max_valid_any_hypothesis > 0);
    const locks = reached.filter(({ row }) => row.verdict === "FRAME_LOCKED");
    return { id, label, tier, key, total: rows.length, searched: searched.length,
      reached: reached.length, locks: locks.length, witness: reached[0],
      active: !excluded.has(id) };
  });
}

// With disjoint registered evidence families, collapsing the denominator
// requires withdrawing every family that contributes a qualifying row.
export function withdrawalSet(results) {
  return results.filter(arm => arm.active && arm.reached > 0).map(arm => arm.label);
}

async function mount(root) {
  const sources = ["H344f_null.json", "H350_null_specificity.json", "H350b_need_sweep.json"];
  const [physical, study, sweep] = await Promise.all(sources.map(async file => {
    const response = await fetch(new URL("../evidence/" + file, import.meta.url));
    if (!response.ok) throw new Error("Missing evidence file");
    return response.json();
  }));

  const controls = root.querySelector("fieldset");
  const setting = root.querySelector("select");
  const status = root.querySelector("[role=status]");
  const witness = root.querySelector("pre");
  const body = root.querySelector("tbody");
  const options = arms.map(([id, label]) => {
    const container = document.createElement("label");
    const input = document.createElement("input");
    input.type = "checkbox";
    input.value = id;
    input.checked = true;
    container.append(input, " " + label);
    controls.append(container);
    return input;
  });

  function render() {
    const excluded = new Set(options.filter(input => !input.checked).map(input => input.value));
    const results = audit(physical, study, Number(setting.value), excluded);
    body.replaceChildren();
    for (const arm of results) {
      const row = body.insertRow();
      const header = document.createElement("th");
      header.scope = "row";
      header.textContent = arm.label;
      row.append(header);
      for (const value of [arm.tier, arm.total, arm.searched, arm.reached, arm.locks]) {
        row.insertCell().textContent = arm.active ? String(value) : "—";
      }
    }

    const cuts = withdrawalSet(results);
    const supporting = results.filter(arm => arm.active && arm.reached > 0);
    const tally = supporting.reduce(([locks, reached], arm) =>
      [locks + arm.locks, reached + arm.reached], [0, 0]);
    status.textContent = cuts.length
      ? `${tally[0]} locks in ${tally[1]} trials that reached agreement. Withdraw ${cuts.join(" and ")} to remove all agreement-level observations.`
      : "Agreement untested in this selection. The denominator is zero.";
    const arm = supporting[0];
    witness.textContent = arm ? JSON.stringify({
      source: sources[1],
      pointer: `/${arm.key}/rows/${arm.witness.index}`,
      observation: arm.witness.row,
    }, null, 2) : "No qualifying observation.";
  }

  root.addEventListener("change", render);
  const loose = sweep.rows.find(row => row.need === 1);
  const strict = sweep.rows.find(row => row.need === 2);
  root.querySelector("[data-sweep]").textContent =
    `One required frame: ${loose.false_locks}/${loose.n} false locks. Two required frames: ${strict.false_locks}/${strict.n}. Both settings recorded ${strict.cksum_valid_frames} checksum-valid frames in this separate synthetic sweep.`;
  render();
  root.disabled = false;
}

if (typeof document !== "undefined") {
  const root = document.querySelector("[data-claim-workbench]");
  if (root) mount(root).catch(() => {
    root.querySelector("[role=status]").textContent =
      "The evidence files could not be loaded. The source links below provide the records for offline inspection.";
  });
}
