"""Does B's stock still pile up at the ports when spreading it out is made worthwhile?

Two options, each a toggle on the site (off in the report):
  site_cap          at most this much research (open + covert) per facility per round
  inland_hardening  inland facilities (4-10) lose only 1 - h of what an inspection or strike takes

For each setting we play the report's game (heat rule A, baseline B, zeta = 10, B updates its
belief) over many seeds per type and record breakouts and the share of B's stock at the three
ports after rounds 5, 10 and 20 (a game that ended earlier counts its final stock).

    python -m experiments.spread_experiments [--seeds 100]
"""
from __future__ import annotations

import argparse
import csv
import pathlib
from multiprocessing import Pool

from wargame import engine as E

RESULTS = pathlib.Path(__file__).resolve().parent.parent / 'results'

# (label, extra params). The second block lowers B's budget to restore the report's balance.
SETTINGS = [
    ('neither (report)', {}),
    ('cap 15', dict(site_cap=15)),
    ('cap 20', dict(site_cap=20)),
    ('cap 30', dict(site_cap=30)),
    ('harden 0.5', dict(inland_hardening=0.5)),
    ('harden 0.75', dict(inland_hardening=0.75)),
    ('cap 20 + harden 0.5', dict(site_cap=20, inland_hardening=0.5)),
    ('cap 20, budget 70', dict(site_cap=20, budget=70)),
    ('harden 0.5, budget 57', dict(inland_hardening=0.5, budget=57)),
    ('cap 20 + harden 0.5, budget 60', dict(site_cap=20, inland_hardening=0.5, budget=60)),
    ('cap 20 + harden 0.5, budget 62', dict(site_cap=20, inland_hardening=0.5, budget=62)),
]
CHECK_ROUNDS = (5, 10, 20)


def port_share(m) -> float:
    tot = sum(m)
    return sum(m[i - 1] for i in E.IMPORT_NODES) / tot if tot > 1e-9 else 0.0


def one_game(args):
    label, extra, seed, a_type = args
    g = E.new_game(dict(seed=seed, a_type=a_type, **extra))
    shares = {}
    while E.step(g) is not None:
        if g.t - 1 in CHECK_ROUNDS:
            shares[g.t - 1] = port_share(g.m)
    final = port_share(g.m)
    row = dict(setting=label, seed=seed, a_type=a_type, budget=g.params['budget'],
               site_cap=g.params['site_cap'], inland_hardening=g.params['inland_hardening'],
               breakout=int(g.cum_p >= g.params['breakout_goal']),
               end_round=g.end_round if g.end_round is not None else '',
               progress=round(g.cum_p, 3))
    for r in CHECK_ROUNDS:
        row[f'port_share_r{r}'] = round(shares.get(r, final), 4)
    return row


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--seeds', type=int, default=100)
    ap.add_argument('--procs', type=int, default=8)
    args = ap.parse_args()
    jobs = [(lab, ex, s, t) for lab, ex in SETTINGS for t in ('L', 'H') for s in range(1, args.seeds + 1)]
    with Pool(args.procs) as pool:
        rows = pool.map(one_game, jobs, chunksize=4)

    RESULTS.mkdir(exist_ok=True)
    with open(RESULTS / 'spread.csv', 'w', newline='') as fh:
        w = csv.DictWriter(fh, fieldnames=list(rows[0]))
        w.writeheader()
        w.writerows(rows)

    n = args.seeds
    lines = ['# Spreading B\'s stock away from the coast', '',
             f'Heat-rule A, baseline B, zeta = 10, B updates its belief; {n} seeds per type. '
             'Breakouts are per 100 games. Port share is the share of B\'s stock at facilities 1-3 '
             'after the round (final stock if the game ended earlier), averaged over both types.', '',
             '| Setting | Budget | Breakouts Low | Breakouts High | Port share r5 | r10 | r20 |',
             '|---|---|---|---|---|---|---|']
    for lab, ex in SETTINGS:
        rs = [r for r in rows if r['setting'] == lab]
        bo = {t: 100 * sum(r['breakout'] for r in rs if r['a_type'] == t) / n for t in ('L', 'H')}
        sh = {k: 100 * sum(r[f'port_share_r{k}'] for r in rs) / len(rs) for k in CHECK_ROUNDS}
        lines.append(f"| {lab} | {rs[0]['budget']:g} | {bo['L']:.0f} | {bo['H']:.0f} | "
                     f"{sh[5]:.0f}% | {sh[10]:.0f}% | {sh[20]:.0f}% |")
    lines += ['', 'Why stock piles up at the coast: imports land at the ports every round, and under the heat '
              'rule B ships stock out of a hot facility just before the inspection it can predict, so '
              'stock pools wherever research is cheapest to feed. Both options spread it out, but spread '
              'stock is harder for A to hit, so B breaks out far more often at the same budget. Each '
              'option needs a lower research budget to restore the report\'s balance (about 66/44).']
    (RESULTS / 'spread_tables.md').write_text('\n'.join(lines) + '\n')
    print('\n'.join(lines))


if __name__ == '__main__':
    main()
