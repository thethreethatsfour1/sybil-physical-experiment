#!/usr/bin/env node
// Every internal link on the published site, checked against the live build:
// HTTP status, and for a #fragment, whether that id exists in the destination.
//
// This exists because one link was dead and nothing noticed. proof.html pointed at
// `./#3-the-experiment-...`, a kramdown attribute-list id that the Pages build does
// not apply -- the heading renders with kramdown's own auto id, which strips the
// leading digit. The page returned 200, so no ordinary link checker would complain:
// the anchor, not the page, was missing.
//
// Usage:  node code/verify_links.mjs [base-url]
// Exit 0 = every link and every fragment resolves.

const BASE = (process.argv[2] || 'https://thethreethatsfour1.github.io/sybil-physical-experiment/')
  .replace(/\/?$/, '/');
const ORIGIN = new URL(BASE).origin;
const PAGES = ['', 'tools.html', 'proof.html', 'lab.html', 'scope.html', 'bench.html',
  'ancestry.html', 'about-sybil.html', 'demo.html', 'press.html', 'questions.html'];
// Anchors built at runtime by page scripts, which a static scan cannot see.
const RUNTIME_LINKS = [
  ['assets/scanner-live.mjs', './#4-the-part-that-matters-the-controls-and-self-falsification'],
  ['assets/scanner-live.mjs', 'proof.html#replay-the-captures'],
];

const cache = new Map();
async function doc(u) {
  if (!cache.has(u)) {
    const r = await fetch(u);
    cache.set(u, { status: r.status, body: r.ok ? await r.text() : '' });
  }
  return cache.get(u);
}

const bad = [];
let checked = 0;

async function one(from, href, pageUrl) {
  if (href.startsWith('mailto:')) return;
  if (/^https?:/.test(href) && !href.startsWith(ORIGIN)) return;
  checked++;
  const i = href.indexOf('#');
  const frag = i >= 0 ? href.slice(i + 1) : '';
  const target = i >= 0 ? href.slice(0, i) : href;
  const abs = !target ? pageUrl
    : target.startsWith('/') ? ORIGIN + target
    : new URL(target, pageUrl).href;
  const d = await doc(abs);
  if (d.status !== 200) return void bad.push([from, href, 'HTTP ' + d.status]);
  if (frag && !new RegExp('id="' + frag.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '"').test(d.body))
    bad.push([from, href, 'NO SUCH ANCHOR #' + frag]);
}

for (const p of PAGES) {
  const pageUrl = BASE + p;
  const d = await doc(pageUrl);
  if (d.status !== 200) { bad.push([p || '/', '(the page itself)', 'HTTP ' + d.status]); continue; }
  for (const h of new Set([...d.body.matchAll(/href="([^"]+)"/g)].map(m => m[1])))
    await one(p || '/', h, pageUrl);
}
for (const [from, href] of RUNTIME_LINKS) await one(from, href, BASE);

console.log('checked ' + checked + ' internal links over ' + PAGES.length +
            ' pages plus ' + RUNTIME_LINKS.length + ' built at runtime');
if (!bad.length) { console.log('PASS -- every link and every fragment resolves'); process.exit(0); }
for (const b of bad) console.log('BROKEN  ' + b[0].padEnd(26) + b[1].padEnd(64) + b[2]);
console.log('\nFAIL -- ' + bad.length + ' broken');
process.exit(1);
