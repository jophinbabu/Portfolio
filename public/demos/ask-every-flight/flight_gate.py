#!/usr/bin/env python3
"""Ask every flight before a release goes on. No extra packages needed.

    python3 flight_gate.py counts.csv --expected flights.txt

counts.csv     flight,worked,failed   (new version only, since the release began)
flights.txt    one flight per line    (so a flight nobody has tried is not forgotten)

A flight can be any group: station, language, app version, payment type.
Count one result per passenger, not per click.

Exit code   0 every flight is clear       go on
            1 a flight is broken          roll back
            3 not enough check-ins yet    wait, or send test check-ins
            2 the input is wrong

You can run it as often as you like. The limits stay valid at every look.

Concept by Jophin Babu, https://jophinbabu.in
"""
import argparse
import math
import re
import sys

TINY = 1e-9
WORDS = {"stop": "STOP ", "wait": "wait ", "clear": "clear"}
CODES = {"clear": 0, "stop": 1, "wait": 3}


def limits(normal, broken, alarm, miss, groups):
    k = math.log(broken * (1 - normal) / (normal * (1 - broken)))
    return (math.log(groups / alarm) / k,
            math.log(1 / miss) / k,
            math.log((1 - normal) / (1 - broken)) / k)


def judge(worked, failed, up, down, slope):
    n = worked + failed
    if failed + TINY >= up + slope * n:
        return "stop"
    if failed - TINY <= slope * n - down:
        return "clear"
    return "wait"


def read_counts(text):
    sums, first = {}, True
    for number, line in enumerate(text.lstrip("\ufeff").splitlines(), 1):
        if not line.strip():
            continue
        cells = [c.strip() for c in re.split(r"[,;\t]", line)]
        header = first and len(cells) == 3 and not re.search(r"[0-9]", cells[1] + cells[2])
        first = False
        if header:
            continue
        if len(cells) != 3 or not cells[0]:
            raise ValueError(f"line {number}: write a name and two numbers, like A12,40,0")
        if not all(re.fullmatch(r"[0-9]{1,9}", c) for c in cells[1:]):
            raise ValueError(f"line {number}: worked and failed must be whole numbers, 0 or more")
        old = sums.get(cells[0], (0, 0))
        sums[cells[0]] = (old[0] + int(cells[1]), old[1] + int(cells[2]))
    return sums


def share(text):
    value = float(text)
    if not 0 < value < 1:
        raise argparse.ArgumentTypeError("must be between 0 and 1, for example 0.01")
    return value


def main(argv=None):
    p = argparse.ArgumentParser(description="Ask every flight before a release goes on.")
    p.add_argument("counts", help="CSV file: flight,worked,failed. Use - for standard input")
    p.add_argument("--expected", help="text file with one flight per line")
    p.add_argument("--normal", type=share, default=0.01, help="failures that are normal (0.01 is 1%%)")
    p.add_argument("--broken", type=share, default=0.5, help="failures that mean the flight is broken")
    p.add_argument("--alarm", type=share, default=0.01, help="chance of a false stop, all flights together")
    p.add_argument("--miss", type=share, default=0.05, help="chance that a broken flight is cleared")
    a = p.parse_args(argv)
    if a.broken <= a.normal:
        p.error("--broken must be larger than --normal")
    try:
        if a.counts == "-":
            counts = read_counts(sys.stdin.read())
        else:
            with open(a.counts, encoding="utf-8-sig") as f:
                counts = read_counts(f.read())
        if a.expected:
            with open(a.expected, encoding="utf-8-sig") as f:
                for name in f.read().splitlines():
                    if name.strip():
                        counts.setdefault(name.strip(), (0, 0))
        if not counts:
            raise ValueError("no flights found")
    except (OSError, ValueError) as problem:
        print(f"Cannot read the input. {problem}", file=sys.stderr)
        return 2

    lim = limits(a.normal, a.broken, a.alarm, a.miss, len(counts))
    said = {name: judge(w, f, *lim) for name, (w, f) in counts.items()}
    order = ["stop", "wait", "clear"]
    for name in sorted(counts, key=lambda x: order.index(said[x])):
        w, f = counts[name]
        print(f"{WORDS[said[name]]}  {name}  {w} worked, {f} failed")
    total = sum(w + f for w, f in counts.values())
    good = sum(w for w, _ in counts.values())
    if total:
        print(f"Average: {100 * good / total:.2f}% worked. This number alone does not decide.")
    answer = next(x for x in order if x in said.values())
    many = {x: sum(v == x for v in said.values()) for x in order}
    print({"stop": f"STOP. {many['stop']} of {len(counts)} are broken. Roll back.",
           "wait": f"WAIT. {many['wait']} of {len(counts)} do not have enough check-ins yet.",
           "clear": f"CLEAR. All {len(counts)} are fine. Go on."}[answer])
    return CODES[answer]


if __name__ == "__main__":
    sys.exit(main())
