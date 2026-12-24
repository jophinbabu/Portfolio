"""How long was a surface wet, and can mold grow in that time?

Reads hourly readings and prints, for every surface probe: hours with water,
hours damp enough for mold, and the mold index of ASHRAE Standard 160
(addendum e, the VTT model). Needs nothing but Python 3.9 or newer.

    python wet_hours.py readings.csv "Wardrobe back C=wood" "Duct C=metal"

The first line of the file names the columns: a time, the room temperature in
Celsius, the relative humidity in percent, then one column per surface probe.

Concept by Jophin Babu, December 2026. Not a building inspection.
"""

from __future__ import annotations

import csv
import math
import sys
from dataclasses import dataclass
from typing import Iterable, Optional


@dataclass(frozen=True)
class Material:
    """One sensitivity class: tables 6.1.1 and 6.1.2 of the addendum."""

    k1_start: float  # growth intensity while the index is below 1
    k1_later: float  # and from 1 on
    w: int
    a: float
    b: float
    c: float
    rh_min: float  # lowest humidity at which mold can start, in percent
    bend: float  # above this temperature, rh_min applies as it is


MATERIALS = {
    "wood": Material(1.0, 2.0, 0, 1.0, 7.0, 2.0, 80.0, 20.0),
    "paper": Material(0.578, 0.386, 1, 0.3, 6.0, 1.0, 80.0, 20.0),
    "cement": Material(0.072, 0.097, 1, 0.0, 5.0, 1.5, 85.0, 7.0),
    "metal": Material(0.033, 0.014, 1, 0.0, 3.0, 1.0, 85.0, 7.0),
}
LIMIT = 3.0  # the standard: a design must stay below, mold is visible from here
DECLINE = 0.1  # share of the decline on pine, if nobody has tested the material


def saturation(t: float) -> float:
    """Vapor pressure of saturated air in Pa (Alduchov and Eskridge, 1996)."""
    return 610.94 * math.exp(17.625 * t / (t + 243.04))


def dew_point(t: float, rh: float) -> float:
    g = math.log(max(rh, 0.1) / 100) + 17.625 * t / (243.04 + t)
    return 243.04 * g / (17.625 - g)


def surface_rh(t: float, rh: float, surface: float) -> float:
    """Humidity of the room air right at the surface, 100 at most."""
    return min(100.0, rh * saturation(t) / saturation(surface))


def critical_rh(surface: float, m: Material) -> float:
    if surface > m.bend:
        return m.rh_min
    return max(m.rh_min, -0.00267 * surface**3 + 0.16 * surface**2 - 3.13 * surface + 100)


def index_after_hour(index: float, dry: int, surface: float, rh: float, m: Material) -> tuple[float, int]:
    """One hour of the mold index. `dry` counts the hours since it was damp enough."""
    critical = critical_rh(surface, m)
    if surface <= 0 or rh <= critical:
        dry += 1
        loss = 0.00133 if dry <= 6 else 0.0 if dry < 24 else 0.000667
        return max(0.0, index - loss * DECLINE), dry
    x = (critical - rh) / (critical - 100)
    highest = m.a + m.b * x - m.c * x * x
    k1 = m.k1_start if index < 1 else m.k1_later
    k2 = max(0.0, 1 - math.exp(2.3 * (index - highest)))
    slow = 168 * math.exp(-0.68 * math.log(surface) - 13.9 * math.log(rh) + 0.14 * m.w + 66.02)
    return index + k1 * k2 / slow, 0


@dataclass
class Summary:
    known: int = 0
    water: int = 0
    damp: int = 0
    longest: int = 0
    peak: float = 0.0
    visible_after: Optional[int] = None


Reading = tuple[Optional[float], Optional[float], Optional[float]]


def summarize(readings: Iterable[Reading], material: str) -> Summary:
    """`readings` holds room temperature, room humidity and surface temperature per hour.

    A missing value is None. Nothing is guessed: the index waits for that hour.
    """
    m, s = MATERIALS[material], Summary()
    index, dry, streak = 0.0, 0, 0
    for hour, (t, rh, surface) in enumerate(readings):
        if t is None or rh is None or surface is None:
            streak = 0
            continue
        s.known += 1
        at_surface = surface_rh(t, rh, surface)
        index, dry = index_after_hour(index, dry, surface, at_surface, m)
        water = rh * saturation(t) >= 100 * saturation(surface)
        damp = water or at_surface > critical_rh(surface, m)
        s.water += water
        s.damp += damp
        streak = streak + 1 if damp else 0
        s.longest = max(s.longest, streak)
        s.peak = max(s.peak, index)
        if s.visible_after is None and index >= LIMIT:
            s.visible_after = hour
    return s


def number(text: str) -> Optional[float]:
    try:
        return float(text)
    except ValueError:
        return None


def main(args: list[str]) -> int:
    if not args:
        print(__doc__)
        return 2
    materials = dict(a.rsplit("=", 1) for a in args[1:])
    unknown = sorted(set(materials.values()) - set(MATERIALS))
    if unknown:
        print(f"Unknown material: {', '.join(unknown)}. Choose from {', '.join(MATERIALS)}.", file=sys.stderr)
        return 2
    with open(args[0], newline="", encoding="utf-8-sig") as file:
        rows = list(csv.reader(file))
    names, body = rows[0], rows[1:]
    for column in range(3, len(names)):
        readings = [(number(r[1]), number(r[2]), number(r[column])) for r in body]
        material = materials.get(names[column], "paper")
        s = summarize(readings, material)
        seen = "never visible" if s.visible_after is None else f"visible after {s.visible_after // 24} days"
        print(f"{names[column]} ({material}): {s.water} h water, {s.damp} h damp, longest {s.longest} h, mold index {s.peak:.2f}, {seen}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main(sys.argv[1:]))
