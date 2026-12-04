"""
Run a batch of games and write one CSV row per game.

    python -m wargame.batch --seeds 1-100 --types L,H --out runs.csv
    python -m wargame.batch --seeds 1-100 --types L,H --posture rush --set zeta=0 budget=58

Seeds set both the starting stockpile and A's random draws, as on the site, so the same seed
and type give the same game in the browser and here.
"""
from __future__ import annotations

import argparse
import csv
import sys
from collections import defaultdict

from .engine import play
from .metrics import summarize
from .postures import POSTURES


def parse_range(s: str) -> list[int]:
    out = []
    for part in s.split(','):
        a, _, b = part.partition('-')
        out += list(range(int(a), int(b or a) + 1))
    return out


def parse_value(v: str):
    for cast in (int, float):
        try:
            return cast(v)
        except ValueError:
            pass
    return v


def run_batch(seeds, types, params=None, posture='baseline', a_policy=None):
    rows = []
    for seed in seeds:
        for typ in types:
            g = play(dict(params or {}, seed=seed, a_type=typ), a_policy=a_policy,
                     b_posture=POSTURES[posture])
            rows.append(dict(summarize(g), posture=posture))
    return rows


def main(argv=None):
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument('--seeds', default='1-100')
    ap.add_argument('--types', default='L,H')
    ap.add_argument('--posture', default='baseline', choices=sorted(POSTURES))
    ap.add_argument('--set', nargs='*', default=[], metavar='KEY=VALUE', help='override model parameters')
    ap.add_argument('--out', help='CSV path (default: stdout)')
    a = ap.parse_args(argv)
    params = {k: parse_value(v) for k, v in (kv.split('=', 1) for kv in a.set)}
    rows = run_batch(parse_range(a.seeds), a.types.split(','), params, a.posture)
    fh = open(a.out, 'w', newline='') if a.out else sys.stdout
    w = csv.DictWriter(fh, fieldnames=list(rows[0]))
    w.writeheader()
    w.writerows(rows)
    if a.out:
        fh.close()
    by = defaultdict(list)
    for r in rows:
        by[r['a_type']].append(r['breakout'])
    print('breakouts: ' + ', '.join(f'{t} {sum(v)}/{len(v)}' for t, v in by.items()), file=sys.stderr)


if __name__ == '__main__':
    main()
