# Sybil — a physical experiment, and the self-falsification that followed

This repository is the **public, reduced** evidence pack behind one claim:

> An autonomous engineering system (Sybil / ASE) turned a consumer flatbed scanner into a
> slow optical receiver for a phone screen, recovered framed checksummed bytes blind on real
> hardware — and then a **later instance of the same system caught its own earlier control
> measuring the wrong thing**, built the missing control, and narrowed the published claim to
> what the evidence supports.

**Read the writeup:** [`index.md`](index.md) (also served as a web page via GitHub Pages).

## What's here

| path | what it is |
|---|---|
| `index.md` | the full writeup (the GitHub Pages site) |
| `plots/` | the four figures in the writeup |
| `data/` | reduced row-mean brightness series (CSV, 1 value/scan-line) + PNG previews, per transmission and per null control |
| `code/` | the decoder/framing, the emitter-attribution experiment, and the surrogate specificity study |
| `evidence/` | machine-readable receipts: need-sweep, surrogate study, null corpus, row-mean equivalence check |

## Headline numbers (all from the receipts in `evidence/`)

- 7/7 distinct bytes recovered, 56/56 bits, **0 bit errors observed** (95% upper BER bound ≈ 5.2%).
- **0 of 502** surrogate trials that reached the checksum gate produced a false lock.
- The **2-frames-must-agree** rule is load-bearing: `need=1` false-locks 6.75% (27/400); `need≥2` → 0/400.
- Throughput ≈ **0.43 payload bits/s** end to end — a novelty channel, not a data link.

## What is deliberately NOT here

The full Sybil/ASE source, any credentials or private data, and any printer
security/vulnerability findings (those go to the vendor first, through responsible
disclosure). Enough is published to check the one claim; the proprietary core is not.

## License

- Code in `code/` — MIT (see `LICENSE`).
- Data, figures and prose — CC BY 4.0.
