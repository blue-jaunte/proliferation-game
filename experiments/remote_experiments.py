"""Can B get more of its stock behind the mountain (facilities 7-10) by the end of the game?

Two options, each a toggle on the site (off in the report):
  remote_heat    research at 7-10 gives off this share of normal heat (quieter, more discreet)
  remote_access  an inspection round covers 3 of facilities 1-6, or 1 of 7-10 plus 1 of 1-6

For each setting we play the report's game (heat rule A, baseline B, zeta = 10, B updates its
belief) and record breakouts and the share of B's stock at 7-10 and at the ports. A second
table repeats the main settings against the one-round equilibrium A (stage-game branch).

    python -m experiments.remote_experiments [--seeds 100] [--eq-seeds 40]
"""
from __future__ import annotations

import argparse
import csv
import pathlib
from multiprocessing import Pool

from wargame import engine as E, stage_game as SG

RESULTS = pathlib.Path(__file__).resolve().parent.parent / 'results'
REMOTE = [i - 1 for i in E.REMOTE_NODES]
PORTS = [i - 1 for i in E.IMPORT_NODES]

SETTINGS = [
    ('report', {}),
    ('quiet 0.5', dict(remote_heat=0.5)),
    ('quiet 0.25', dict(remote_heat=0.25)),
    ('quiet 0.1', dict(remote_heat=0.1)),
    ('quiet 0 (no heat)', dict(remote_heat=0.0)),
    ('hard to reach', dict(remote_access=1)),
    ('hard to reach + quiet 0.5', dict(remote_access=1, remote_heat=0.5)),
    ('quiet 0.1, budget 65', dict(remote_heat=0.1, budget=65)),
    ('quiet 0, budget 55', dict(remote_heat=0.0, budget=55)),
    ('hard to reach, budget 75', dict(remote_access=1, budget=75)),
    ('hard to reach + quiet 0.25, budget 65', dict(remote_access=1, remote_heat=0.25, budget=65)),
]
EQ_SETTINGS = [s for s in SETTINGS if s[0] in
               ('report', 'quiet 0.1', 'hard to reach', 'quiet 0 (no heat)')] + \
              [('hard to reach + quiet 0.1', dict(remote_access=1, remote_heat=0.1))]


def shares(m):
    tot = sum(m)
    if tot <= 1e-9:
        return 0.0, 0.0
    return sum(m[i] for i in REMOTE) / tot, sum(m[i] for i in PORTS) / tot


def one_game(args):
    label, extra, seed, a_type, policy = args
    g = E.new_game(dict(seed=seed, a_type=a_type, **extra))
    pol = SG.equilibrium_policy() if policy == 'stage_eq' else None
    r10 = None
    while E.step(g, a_policy=pol) is not None:
        if g.t - 1 == 10:
            r10 = shares(g.m)
    end = shares(g.m)
    r10 = r10 or end
    return dict(setting=label, policy=policy, seed=seed, a_type=a_type, budget=g.params['budget'],
                remote_heat=g.params['remote_heat'], remote_access=g.params['remote_access'],
                breakout=int(g.cum_p >= g.params['breakout_goal']), progress=round(g.cum_p, 3),
                remote_share_r10=round(r10[0], 4), remote_share_end=round(end[0], 4),
                port_share_end=round(end[1], 4))


def table(rows, settings, n, title):
    out = [title, '', '| Setting | Budget | Breakouts Low | Breakouts High | At 7-10, round 10 | At 7-10, end | At ports, end |',
           '|---|---|---|---|---|---|---|']
    for lab, _ in settings:
        rs = [r for r in rows if r['setting'] == lab]
        bo = {t: 100 * sum(r['breakout'] for r in rs if r['a_type'] == t) / n for t in 'LH'}
        avg = lambda k: 100 * sum(r[k] for r in rs) / len(rs)   # noqa: E731
        out.append(f"| {lab} | {rs[0]['budget']:g} | {bo['L']:.0f} | {bo['H']:.0f} | "
                   f"{avg('remote_share_r10'):.0f}% | {avg('remote_share_end'):.0f}% | {avg('port_share_end'):.0f}% |")
    return out


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--seeds', type=int, default=100)
    ap.add_argument('--eq-seeds', type=int, default=40)
    ap.add_argument('--procs', type=int, default=4)
    a = ap.parse_args()
    jobs = [(lab, ex, s, t, 'heat') for lab, ex in SETTINGS for t in 'LH' for s in range(1, a.seeds + 1)]
    jobs += [(lab, ex, s, t, 'stage_eq') for lab, ex in EQ_SETTINGS for t in 'LH' for s in range(1, a.eq_seeds + 1)]
    with Pool(a.procs) as pool:
        rows = pool.map(one_game, jobs, chunksize=4)
    RESULTS.mkdir(exist_ok=True)
    with open(RESULTS / 'remote.csv', 'w', newline='') as fh:
        w = csv.DictWriter(fh, fieldnames=list(rows[0]))
        w.writeheader()
        w.writerows(rows)
    heat = [r for r in rows if r['policy'] == 'heat']
    eq = [r for r in rows if r['policy'] == 'stage_eq']
    lines = ['# Getting B\'s stock behind the mountain (facilities 7-10)', '',
             'Baseline B, zeta = 10, B updates its belief. Breakouts are per 100 games. Stock shares '
             'are averaged over both types; "end" is the stock when the game ends.', '']
    lines += table(heat, SETTINGS, a.seeds, f'## Against the report\'s heat-rule A ({a.seeds} seeds per type)')
    lines += [''] + table(eq, EQ_SETTINGS, a.eq_seeds,
                          f'## Against the one-round equilibrium A ({a.eq_seeds} seeds per type, budget 80)')
    lines += ['', 'Quiet sites are the lever that moves stock: A\'s heat-based estimate stops pointing at 7-10, '
              'and B pays less for the heat it makes there. Hard-to-reach sites on their own barely move '
              'stock against the heat rule, because B already dodges its predictable inspections; they '
              'add to quiet sites, most clearly against the equilibrium A. Both make B stronger, so a lower '
              'budget restores the report\'s balance.']
    (RESULTS / 'remote_tables.md').write_text('\n'.join(lines) + '\n')
    print('\n'.join(lines))


if __name__ == '__main__':
    main()
