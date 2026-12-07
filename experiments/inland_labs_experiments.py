"""Labs inland only: the ports store and ship but cannot research, and B values stock at a port at
port_value of stock at a lab. Does stock stay inland through the second half of the game?

    python -m experiments.inland_labs_experiments [--seeds 100]
"""
from __future__ import annotations

import argparse
import pathlib
from multiprocessing import Pool

from wargame import engine as E

RESULTS = pathlib.Path(__file__).resolve().parent.parent / 'results'
SETTINGS = [
    ('report', {}),
    ('labs inland', dict(inland_labs=1)),
    ('labs inland, budget 100', dict(inland_labs=1, budget=100)),
    ('labs inland, budget 120', dict(inland_labs=1, budget=120)),
    ('labs inland, port value 0.3', dict(inland_labs=1, port_value=0.3)),
    ('labs inland, quiet 7-10 (0.25), budget 110', dict(inland_labs=1, remote_heat=0.25, budget=110)),
]


def one_game(args):
    label, extra, seed, a_type = args
    g = E.new_game(dict(seed=seed, a_type=a_type, **extra))
    inland, far = [], []
    while E.step(g) is not None:
        if g.t - 1 >= 11:
            tot = sum(g.m) or 1.0
            inland.append(sum(g.m[3:]) / tot)
            far.append(sum(g.m[6:]) / tot)
    return dict(setting=label, a_type=a_type, breakout=int(g.cum_p >= g.params['breakout_goal']),
                inland=sum(inland) / len(inland) if inland else None, far=sum(far) / len(far) if far else None)


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--seeds', type=int, default=100)
    ap.add_argument('--procs', type=int, default=4)
    a = ap.parse_args()
    jobs = [(lab, ex, s, t) for lab, ex in SETTINGS for t in 'LH' for s in range(1, a.seeds + 1)]
    with Pool(a.procs) as pool:
        rows = pool.map(one_game, jobs, chunksize=4)
    lines = ['# Labs inland only', '',
             f'Heat-rule A, baseline B, zeta = 10; {a.seeds} seeds per type. Shares of B\'s stock are averaged '
             'over rounds 11-20 of games still running.', '',
             '| Setting | Breakouts Low | Breakouts High | At 4-10, rounds 11-20 | At 7-10, rounds 11-20 |', '|---|---|---|---|---|']
    for lab, _ in SETTINGS:
        rs = [r for r in rows if r['setting'] == lab]
        bo = {t: 100 * sum(r['breakout'] for r in rs if r['a_type'] == t) / a.seeds for t in 'LH'}
        inl = [r['inland'] for r in rs if r['inland'] is not None]
        far = [r['far'] for r in rs if r['far'] is not None]
        lines.append(f"| {lab} | {bo['L']:.0f} | {bo['H']:.0f} | {100*sum(inl)/max(1,len(inl)):.0f}% | {100*sum(far)/max(1,len(far)):.0f}% |")
    lines += ['', 'In the report B never needs to go inland: the ports get the imports and can research. B\'s '
              'one-round LP also values stock the same everywhere, so it never ships stock inland for later '
              'use. With labs inland only, and stock at a port worth less than at a lab, B keeps most of its '
              'stock inland. B needs a larger budget to stay competitive, because every unit must travel '
              'and A knows where the labs are.']
    RESULTS.mkdir(exist_ok=True)
    (RESULTS / 'inland_labs_tables.md').write_text('\n'.join(lines) + '\n')
    print('\n'.join(lines))


if __name__ == '__main__':
    main()
