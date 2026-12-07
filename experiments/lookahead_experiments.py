"""Look-ahead B: B prices the heat it makes by how much it will draw A's attention next round
(see engine.lookahead_prices). Does it use zero-heat covert research, and does it break out more?

    python -m experiments.lookahead_experiments [--seeds 100]
"""
from __future__ import annotations

import argparse
import csv
import pathlib
from multiprocessing import Pool

from wargame import engine as E

RESULTS = pathlib.Path(__file__).resolve().parent.parent / 'results'
SETTINGS = [
    ('one-round B (report)', {}),
    ('one-round B, three levels', dict(deep_covert=1)),
    ('look-ahead B', dict(lookahead=1)),
    ('look-ahead B, three levels', dict(lookahead=1, deep_covert=1)),
    ('look-ahead B, three levels, weight 0.5', dict(lookahead=1, deep_covert=1, lookahead_weight=0.5)),
    ('look-ahead B, three levels, weight 0.25', dict(lookahead=1, deep_covert=1, lookahead_weight=0.25)),
    ('look-ahead B (strikes only), three levels', dict(lookahead=1, deep_covert=1, lookahead_dodge=1)),
    ('look-ahead B, three levels, quiet 7-10 (0.25)', dict(lookahead=1, deep_covert=1, remote_heat=0.25)),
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
    with open(RESULTS / 'lookahead.csv', 'w', newline='') as fh:
        w = csv.DictWriter(fh, fieldnames=list(rows[0]))
        w.writeheader()
        w.writerows(rows)
    lines = ['# Look-ahead B', '',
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
    lines += ['', 'The look-ahead B prices one unit of heat at facility i at about v(t+1) * Theta * m\'_i / H\', '
              'where Theta = d_idle * sum(pi) + sum(a) is A\'s expected attention and m\'_i the stock B plans to '
              'have at i next round. It turns to zero-heat covert research, but breaks out less, because the '
              'heat rule\'s inspections are already easy to dodge by moving stock: hiding from them is not '
              'worth the slower research. The report\'s one-round B was already close to the best a B of '
              'this kind can do against the heat rule.']
    (RESULTS / 'lookahead_tables.md').write_text('\n'.join(lines) + '\n')
    print('\n'.join(lines))


if __name__ == '__main__':
    main()
