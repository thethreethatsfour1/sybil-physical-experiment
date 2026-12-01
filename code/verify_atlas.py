#!/usr/bin/env python3
"""Independent verifier for the browser's Policy Atlas certificate (stdlib only)."""
import itertools
import json
import sys
from collections import Counter


def verdict(frames, changes):
    need = 1 if "one" in changes else 3 if "three" in changes else 2
    for _, group in itertools.groupby(frames, key=lambda row: row["clock"]):
        counts = Counter(row["byte"] for row in group if "checksum" in changes
                         or row["check"] == sum(divmod(row["byte"], 16)) % 16)
        if len(counts) != 1 and "agreement" not in changes:
            continue
        for byte, count in counts.items():
            if count >= need:
                return f"LOCK 0x{byte:02X}"
    return "NO FRAME"


def observe(frames, rules):
    base = verdict(frames, ())
    a = verdict(frames, rules[:1])
    if len(rules) == 1:
        return dict(outcomes=[base, a], effect="Flip" if base != a else None)
    b = verdict(frames, rules[1:])
    joint = verdict(frames, rules)
    effect = None
    if base == a == b and joint != base:
        effect = "Joint flip"
    if joint == base and (a != base or b != base):
        effect = "Masked flip"
    if base not in (a, b, joint) and joint not in (a, b):
        effect = "Different joint verdict"
    return dict(outcomes=[base, a, b, joint], effect=effect)


def verify(certificate):
    if certificate["format"] != "sybil-policy-atlas/v1":
        raise ValueError("unrecognized format")
    case = certificate["input"]
    frames = case["frames"]
    if (type(case["name"]) is not str or not case["name"].strip()
            or len(case["name"].encode("utf-16-le")) > 200
            or type(frames) is not list or len(frames) > 12):
        raise ValueError("invalid input")
    last = (-1, -1)
    limits = dict(clock=39, at=2**53 - 1, byte=255, check=15)
    for row in frames:
        if set(row) != set(limits) or any(type(row[key]) is not int or
                                         not 0 <= row[key] <= top for key, top in limits.items()):
            raise ValueError("invalid observation fields")
        key = (row["clock"], row["at"])
        if key <= last:
            raise ValueError("observations out of order")
        last = key
    labels = dict(one="Require one frame", three="Require three frames",
                  checksum="Skip checksum", agreement="Allow other bytes")
    scenarios = [(rule,) for rule in labels] + [
        pair for pair in itertools.combinations(labels, 2) if pair != ("one", "three")]
    claims = certificate["results"]
    if [tuple(claim["ids"]) for claim in claims] != scenarios:
        raise ValueError("missing, reordered, or unrecognized scenarios")

    # Count positions in a separate exhaustive search per scenario.
    final_position = 0
    for claim, rules in zip(claims, scenarios):
        full = observe(frames, rules)
        if claim["full"] != full or claim["label"] != " + ".join(labels[rule] for rule in rules):
            raise ValueError(f"{rules}: full result or label disagrees")
        expected = None
        position = 0
        subsets = (indices for k in range(len(frames) + 1)
                   for indices in itertools.combinations(range(len(frames)), k))
        for position, indices in enumerate(subsets, 1):
            evidence = observe([frames[i] for i in indices], rules)
            if evidence["effect"] and (not full["effect"] or evidence == full):
                expected = dict(indices=list(indices), **evidence)
                break
        final_position = max(position, final_position)
        if expected != claim["witness"]:
            raise ValueError(f"{rules}: witness, interaction, or minimum disagrees")
    if certificate["examined"] != final_position:
        raise ValueError("subset count disagrees")


if __name__ == "__main__":
    try:
        if len(sys.argv) != 2:
            raise ValueError("usage: python3 code/verify_atlas.py certificate.json")
        with open(sys.argv[1], encoding="utf-8") as file:
            verify(json.load(file))
        print("Verified all nine scenarios, exact minima, and stated absences.")
    except (OSError, ValueError, TypeError, KeyError) as error:
        sys.exit(f"Verification failed: {error}")
