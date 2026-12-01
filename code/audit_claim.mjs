import { readFile } from "node:fs/promises";
import { audit, withdrawalSet } from "../assets/claim-workbench.mjs";

const [setting = "2", ...withdraw] = process.argv.slice(2);
const [physical, study] = await Promise.all(
  ["H344f_null.json", "H350_null_specificity.json"].map(async file =>
    JSON.parse(await readFile(new URL("../evidence/" + file, import.meta.url), "utf8"))),
);

const need = Number(setting);
const results = audit(physical, study, need, new Set(withdraw));
if (!["2", "3"].includes(setting) ||
    withdraw.some(id => !results.some(arm => arm.id === id))) {
  console.error("Usage: node code/audit_claim.mjs [2|3] [static floor lines reverse blocks random ...]");
  process.exitCode = 2;
} else {
  console.log(JSON.stringify({ need, arms: results, minimumWithdrawal: withdrawalSet(results) }, null, 2));
}
