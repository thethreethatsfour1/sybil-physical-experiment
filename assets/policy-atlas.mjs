export const rules = [
  ["one", "Require one frame"],
  ["three", "Require three frames"],
  ["checksum", "Skip checksum"],
  ["agreement", "Allow other bytes"],
];

const base = { need: 2, checksum: true, unanimous: true };
const hex = byte => "0x" + byte.toString(16).padStart(2, "0").toUpperCase();
export const checksum = byte => ((byte >> 4) + (byte & 15)) & 15;

export function parseCase(input) {
  const { name, frames } = input ?? {};
  if (typeof name !== "string" || !name.trim() || name.length > 100 ||
      !Array.isArray(frames) || frames.length > 12) {
    throw new Error("Provide a name and up to 12 frame observations.");
  }
  let previousClock = 0;
  let previousOffset = -1;
  for (const [index, frame] of frames.entries()) {
    const { clock, at, byte, check } = frame ?? {};
    if (!Number.isSafeInteger(clock) || clock < 0 || clock > 39 ||
        !Number.isSafeInteger(at) || at < 0 ||
        !Number.isInteger(byte) || byte < 0 || byte > 255 ||
        !Number.isInteger(check) || check < 0 || check > 15 ||
        clock < previousClock || (clock === previousClock && at <= previousOffset)) {
      throw new Error("Invalid observation " + (index + 1) + ". Order by clock index, then strictly increasing symbol offset.");
    }
    previousClock = clock;
    previousOffset = at;
  }
  return { name, frames: frames.map(({ clock, at, byte, check }) => ({ clock, at, byte, check })) };
}

export function verdict(frames, changes = []) {
  const policy = { ...base };
  if (changes.includes("one")) policy.need = 1;
  if (changes.includes("three")) policy.need = 3;
  if (changes.includes("checksum")) policy.checksum = false;
  if (changes.includes("agreement")) policy.unanimous = false;
  const clocks = new Map();
  for (const { clock, byte, check } of frames) {
    if (policy.checksum && check !== checksum(byte)) continue;
    if (!clocks.has(clock)) clocks.set(clock, new Map());
    const counts = clocks.get(clock);
    counts.set(byte, (counts.get(byte) ?? 0) + 1);
  }
  for (const counts of clocks.values()) {
    if (policy.unanimous && counts.size !== 1) continue;
    for (const [byte, count] of counts) {
      if (count >= policy.need) return "LOCK " + hex(byte);
    }
  }
  return "NO FRAME";
}

export function scenarios() {
  const cases = rules.map(([id, label]) => ({ ids: [id], label }));
  for (let a = 0; a < rules.length; a++) {
    for (let b = a + 1; b < rules.length; b++) {
      if (a === 0 && b === 1) continue;
      cases.push({ ids: [rules[a][0], rules[b][0]], label: rules[a][1] + " + " + rules[b][1] });
    }
  }
  return cases;
}

export function effects(frames, ids) {
  const original = verdict(frames);
  const a = verdict(frames, [ids[0]]);
  if (ids.length === 1) return { outcomes: [original, a], effect: original === a ? null : "Flip" };
  const b = verdict(frames, [ids[1]]);
  const both = verdict(frames, ids);
  let effect = null;
  if (a === original && b === original && both !== original) effect = "Joint flip";
  if ((a !== original || b !== original) && both === original) effect = "Masked flip";
  if (a !== original && b !== original && both !== original && both !== a && both !== b) {
    effect = "Different joint verdict";
  }
  return { outcomes: [original, a, b, both], effect };
}

function* subsets(length, count, start = 0, chosen = []) {
  if (count === 0) {
    yield chosen;
    return;
  }
  for (let i = start; i <= length - count; i++) {
    yield* subsets(length, count - 1, i + 1, [...chosen, i]);
  }
}

export function analyze(raw) {
  const input = parseCase(raw);
  const cases = scenarios();
  const results = cases.map(({ ids, label }) => ({ ids, label, full: effects(input.frames, ids), witness: null }));
  const pending = new Set(results);
  let examined = 0;
  for (let size = 0; size <= input.frames.length && pending.size; size++) {
    for (const indices of subsets(input.frames.length, size)) {
      const retained = indices.map(i => input.frames[i]);
      examined++;
      for (const result of pending) {
        const observed = effects(retained, result.ids);
        if (!observed.effect) continue;
        if (result.full.effect && observed.outcomes.some((value, i) => value !== result.full.outcomes[i])) continue;
        result.witness = { indices, ...observed };
        pending.delete(result);
      }
    }
  }
  return { format: "sybil-policy-atlas/v1", input, examined, results };
}
