"""Three research levels: open, discreet (the report's covert research) and covert (no heat,
less progress, seized less). Does B use the zero-heat level, and what does it change?

    python -m experiments.research_levels_experiments [--seeds 100]
"""
from __future__ import annotations

import argparse
import csv
import pathlib
from multiprocessing import Pool

from wargame import engine as E

RESULTS = pathlib.Path(__file__).resolve().parent.parent / 'results'
SETTINGS = [
    ('report (two levels)', {}),
    ('three levels, covert speed 0.15', dict(deep_covert=1)),
    ('three levels, covert speed 0.10', dict(deep_covert=1, alpha_deep=0.10)),
    ('three levels, covert speed 0.25', dict(deep_covert=1, alpha_deep=0.25)),
    ('three levels, covert speed 0.30', dict(deep_covert=1, alpha_deep=0.30)),
    ('three levels, covert never seized', dict(deep_covert=1, penalty_deep=0.0)),
    ('heat aversion 0.3, two levels', dict(heat_aversion=0.3)),
    ('heat aversion 0.3, three levels', dict(heat_aversion=0.3, deep_covert=1)),
    ('heat aversion 1, two levels', dict(heat_aversion=1.0)),
    ('heat aversion 1, three levels', dict(heat_aversion=1.0, deep_covert=1)),
]


def one_game(args):
    label, extra, seed, a_type = args
    g = E.new_game(dict(seed=seed, a_type=a_type, **extra))
    o = k = z = 0.0
    while E.step(g) is not None:
        r = g.history[-1]
        o += sum(r['n_open']); k += sum(r['n_covert']); z += sum(r['n_deep'])
    tot = sum(g.m) or 1.0
    return dict(setting=label, seed=seed, a_type=a_type, breakout=int(g.cum_p >= g.params['breakout_goal']),
                progress=round(g.cum_p, 3), open=round(o, 3), discreet=round(k, 3), covert=round(z, 3),
                remote_share_end=round(sum(g.m[6:]) / tot, 4), port_share_end=round(sum(g.m[:3]) / tot, 4))


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--seeds', type=int, default=100)
    ap.add_argument('--procs', type=int, default=4)
    a = ap.parse_args()
    jobs = [(lab, ex, s, t) for lab, ex in SETTINGS for t in 'LH' for s in range(1, a.seeds + 1)]
    with Pool(a.procs) as pool:
        rows = pool.map(one_game, jobs, chunksize=4)
    RESULTS.mkdir(exist_ok=True)
    with open(RESULTS / 'research_levels.csv', 'w', newline='') as fh:
        w = csv.DictWriter(fh, fieldnames=list(rows[0]))
        w.writeheader()
        w.writerows(rows)
    lines = ['# Three research levels: open, discreet, covert (no heat)', '',
             f'Heat-rule A, baseline B, zeta = 10, budget 80, B updates its belief; {a.seeds} seeds per type. '
             'Discreet is the report\'s covert research (speed 0.35, 15% heat, 10% seized). Covert makes no '
             'heat, is seized at 5% by default, and has the speed shown.', '',
             '| Setting | Breakouts Low | Breakouts High | Research open / discreet / covert | Stock at 7-10, end |',
             '|---|---|---|---|---|']
    for lab, _ in SETTINGS:
        rs = [r for r in rows if r['setting'] == lab]
        bo = {t: 100 * sum(r['breakout'] for r in rs if r['a_type'] == t) / a.seeds for t in 'LH'}
        O, K, Z = (sum(r[c] for r in rs) for c in ('open', 'discreet', 'covert'))
        T = O + K + Z
        lines.append(f"| {lab} | {bo['L']:.0f} | {bo['H']:.0f} | {100*O/T:.0f}% / {100*K/T:.0f}% / {100*Z/T:.0f}% | "
                     f"{100*sum(r['remote_share_end'] for r in rs)/len(rs):.0f}% |")
    lines += ['', 'B hardly uses the zero-heat level. Its round LP prices heat only through heat aversion '
              '(about 0.1 per unit of heat), which is small next to the progress covert research gives up. '
              'The real cost of heat is that it draws A\'s inspections in later rounds, and the one-round LP '
              'does not see that. Covert research takes over only when heat aversion is high, and then B is '
              'too slow to break out. Making zero-heat research matter needs a B that looks ahead, for '
              'example one that values how heat changes A\'s targeting next round.']
    (RESULTS / 'research_levels_tables.md').write_text('\n'.join(lines) + '\n')
    print('\n'.join(lines))


if __name__ == '__main__':
    main()
