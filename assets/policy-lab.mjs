import { analyze, checksum, rules } from "./policy-atlas.mjs";

const builtins = [
  {
    name: "Synthetic · a bad checksum protects a good lock",
    frames: [
      { clock: 0, at: 5, byte: 165, check: 15 },
      { clock: 0, at: 24, byte: 165, check: 15 },
      { clock: 0, at: 43, byte: 60, check: 14 },
    ],
  },
  {
    name: "Synthetic · two gates must move together",
    frames: [{ clock: 0, at: 0, byte: 60, check: 14 }],
  },
  {
    name: "Synthetic · never pool across clocks",
    frames: [
      { clock: 0, at: 0, byte: 165, check: 15 },
      { clock: 1, at: 0, byte: 165, check: 15 },
    ],
  },
];

const root = document.querySelector("[data-policy-lab]");
const find = selector => root.querySelector(selector);
const picker = find("select");
const editor = find("textarea");
const status = find("[role=status]");
const map = find("[data-map]");
const detail = find("[data-witness]");
const download = find("[data-download]");
const cases = [...builtins];
let active = null;
let scenario = 8;

function node(tag, value) {
  const item = document.createElement(tag);
  item.textContent = value;
  return item;
}

function render() {
  const selected = active.results[scenario];
  const shown = selected.witness ?? selected.full;
  for (const [i, button] of [...map.children].entries()) {
    button.setAttribute("aria-pressed", String(i === scenario));
  }
  detail.replaceChildren(node("h2", selected.label));
  const size = selected.witness?.indices.length;
  const explanation = selected.witness
    ? `${shown.effect} · ${size} retained ${size === 1 ? "observation" : "observations"}. ${selected.full.effect
      ? "The minimum reproduces all full-input verdicts."
      : "This effect appears after dropping observations. Inspect the full-input verdicts below."}`
    : "No qualifying effect in any subset of these observations.";
  detail.append(node("p", explanation));
  const labels = ["Published", rules.find(([id]) => id === selected.ids[0])[1]];
  if (selected.ids.length === 2) labels.push(rules.find(([id]) => id === selected.ids[1])[1], "Both changes");
  const grid = node("div", "");
  grid.className = "atlas-verdicts";
  for (const [i, result] of shown.outcomes.entries()) {
    const cell = node("div", "");
    cell.append(node("span", labels[i]), node("strong", result));
    grid.append(cell);
  }
  detail.append(grid, node("p", "Full input · " + selected.full.outcomes.join(" / ")));
  if (!selected.witness) return;
  const list = node("ul", "");
  for (const index of selected.witness.indices) {
    const { clock, at, byte, check } = active.input.frames[index];
    list.append(node("li", `Observation ${index + 1} · clock ${clock} · symbol ${at} · byte 0x${byte.toString(16).padStart(2, "0").toUpperCase()} · checksum ${check}, expected ${checksum(byte)}`));
  }
  const remove = node("button", "Keep only these observations");
  remove.type = "button";
  remove.addEventListener("click", () => {
    picker.value = "";
    editor.value = JSON.stringify({ name: "Retained observations", frames: selected.witness.indices.map(i => active.input.frames[i]) }, null, 2);
    run();
  });
  detail.append(list, remove);
}

function run() {
  try {
    active = analyze(JSON.parse(editor.value));
    status.textContent = `${active.input.name} · ${active.input.frames.length} observations · ${active.examined} subsets examined`;
    map.replaceChildren();
    for (const [i, item] of active.results.entries()) {
      const button = node("button", "");
      button.type = "button";
      button.append(node("span", item.label), node("small", item.witness
        ? `${item.witness.effect} · ${item.witness.indices.length}${item.full.effect ? "" : " · after removal"}`
        : "None found"));
      button.addEventListener("click", () => {
        scenario = i;
        render();
      });
      map.append(button);
    }
    download.disabled = false;
    render();
  } catch (error) {
    active = null;
    status.textContent = error.message;
    map.replaceChildren();
    detail.replaceChildren();
    download.disabled = true;
  }
}

function load(index) {
  editor.value = JSON.stringify(cases[index], null, 2);
  run();
}

function addChoices(start) {
  for (const [index, item] of cases.entries()) {
    if (index >= start) picker.add(new Option(item.name, String(index)));
  }
}

picker.addEventListener("change", () => {
  if (picker.value !== "") load(Number(picker.value));
});
find("[data-run]").addEventListener("click", run);
editor.addEventListener("input", () => {
  picker.value = "";
  active = null;
  download.disabled = true;
  map.replaceChildren();
  detail.replaceChildren();
  status.textContent = "Input edited. Run the atlas to compare policies.";
});
find("[data-case-file]").addEventListener("change", async event => {
  const file = event.target.files[0];
  event.target.value = "";
  if (!file) return;
  try {
    if (file.size > 64 * 1024) throw new Error("Choose a JSON file under 64 KiB.");
    const input = JSON.parse(await file.text());
    picker.value = "";
    editor.value = JSON.stringify(input?.format === "sybil-policy-atlas/v1" ? input.input : input, null, 2) ?? "";
    run();
  } catch (error) {
    status.textContent = error.message;
  }
});
download.addEventListener("click", () => {
  const url = URL.createObjectURL(new Blob([JSON.stringify(active, null, 2)], { type: "application/json" }));
  const link = node("a", "");
  link.href = url;
  link.download = "sybil-policy-atlas.json";
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
});
addChoices(0);
picker.value = "0";
load(0);

try {
  const response = await fetch(new URL("../evidence/atlas-captures.json", import.meta.url));
  if (!response.ok) throw new Error("Missing captures");
  cases.push(...await response.json());
  addChoices(builtins.length);
} catch {
  find("[data-capture-status]").textContent = "Capture examples are unavailable here. Download the capture observations below.";
}
