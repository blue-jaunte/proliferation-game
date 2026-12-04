"""
Workshop 2: fictitious play on the policy-level breakout game (Lecture 12).

1. Build the matrix game: A picks a whole policy from a menu, B picks a whole posture from
   wargame/postures.py. Each entry is B's breakout rate over the same seeds (A pays it, B gets
   it), so the game is constant-sum and Robinson's theorem applies.
2. Solve it exactly with the minimax LP (Lectures 3-4).
3. Run fictitious play from several initial histories (fictitious counts) and record the
   empirical mixes and the gap V = max_j (x^T P)_j - min_i (P y)_i.

Done for three menus of A policies: single-mode doctrines (always inspect / strike /
blockade, plus the report's heat rule), the heuristic policies, and the heuristics plus the
one-round equilibrium policy.

    python3 experiments/fictitious_play_experiments.py [--seeds 1-100] [--iters 20000]

Writes results/fp_matrix.csv (cached; delete it to rebuild), results/fp_trajectories.csv and
results/fp_tables.md.
"""
import argparse
import csv
import os
import sys
from multiprocessing import Pool

import numpy as np

sys.path.insert(0, os.path.join(os.path.dirname(__file__), '..'))
from wargame import engine as E, stage_game as SG                 # noqa: E402
from wargame.batch import parse_range                             # noqa: E402
from wargame.fictitious_play import fictitious_play, minimax      # noqa: E402
from wargame.learning_inspector import play_learning              # noqa: E402
from wargame.postures import POSTURES                             # noqa: E402

# A's menu: (label, how to play a game). Policies that have no type use the High type's phi
# for mode scores where they need one.
A_MENU = [
    ('heat rule, Low (report)', dict(a_type='L')),
    ('heat rule, High (report)', dict(a_type='H')),
    ('greedy heat rule, High', dict(a_type='H', zeta=0)),
    ('corrected heat reading', dict(a_type='H', learning='uniform')),
    ('Thompson sampling', dict(a_type='H', learning='thompson')),
    ('one-round equilibrium', dict(a_type='H', stage_eq=True)),
    # Single-mode doctrines: always the same mode, at its best target under the heat estimate
    ('always inspect', dict(a_type='H', only='inspect')),
    ('always strike', dict(a_type='H', only='facility')),
    ('always blockade', dict(a_type='H', only='blockade')),
]
MENUS = [
    ('doctrines', [6, 7, 8, 1]),
    ('heuristic menu', [0, 1, 2, 3, 4]),
    ('with one-round equilibrium', [0, 1, 2, 3, 4, 5]),
]


def only_mode(kind):
    def policy(ctx):
        g = ctx.game
        _, vals = E.heat_rule_probs(g.params, ctx.m_hat, g.phi(), g.actions)
        idx = [i for i, a in enumerate(g.actions) if a.kind == kind]
        best = max(idx, key=lambda i: vals[i])
        return [1.0 * (i == best) for i in range(len(g.actions))]
    return policy
B_MENU = ['baseline', 'rush', 'stealth', 'cautious', 'stash_surge']


def play_cell(job):
    i, j, seed = job
    spec = dict(A_MENU[i][1])
    params = dict(seed=seed, a_type=spec.pop('a_type'), **{k: v for k, v in spec.items() if k == 'zeta'})
    posture = POSTURES[B_MENU[j]]
    if spec.get('learning'):
        g = play_learning(params, spec['learning'], posture)
    elif spec.get('only'):
        g = E.play(params, a_policy=only_mode(spec['only']), b_posture=posture)
    elif spec.get('stage_eq'):
        g = E.play(params, a_policy=SG.equilibrium_policy(False), b_posture=posture)
    else:
        g = E.play(params, b_posture=posture)
    return i, j, int(g.cum_p >= g.params['breakout_goal']), g.cum_p


def build_matrix(seeds, workers, path):
    if os.path.exists(path):
        rows = list(csv.DictReader(open(path)))
        if len(rows) == len(A_MENU) * len(B_MENU):
            P = np.zeros((len(A_MENU), len(B_MENU)))
            for r in rows:
                P[int(r['i']), int(r['j'])] = float(r['breakout_rate'])
            return P
    jobs = [(i, j, s) for i in range(len(A_MENU)) for j in range(len(B_MENU)) for s in seeds]
    with Pool(workers) as pool:
        out = pool.map(play_cell, jobs, chunksize=8)
    P = np.zeros((len(A_MENU), len(B_MENU)))
    prog = np.zeros_like(P)
    for i, j, b, c in out:
        P[i, j] += b / len(seeds)
        prog[i, j] += c / len(seeds)
    with open(path, 'w', newline='') as fh:
        w = csv.writer(fh)
        w.writerow(['i', 'j', 'a_policy', 'b_posture', 'breakout_rate', 'mean_progress', 'games'])
        for i in range(len(A_MENU)):
            for j in range(len(B_MENU)):
                w.writerow([i, j, A_MENU[i][0], B_MENU[j], round(P[i, j], 4), round(prog[i, j], 2), len(seeds)])
    return P


def fmt_mix(v, labels):
    return ', '.join(f'{l} {100 * p:.0f}%' for l, p in zip(labels, v) if p > 0.005) or '-'


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--seeds', default='1-100')
    ap.add_argument('--iters', type=int, default=20000)
    ap.add_argument('--workers', type=int, default=4)
    ap.add_argument('--out', default=os.path.join(os.path.dirname(__file__), '..', 'results'))
    a = ap.parse_args()
    os.makedirs(a.out, exist_ok=True)
    P = build_matrix(parse_range(a.seeds), a.workers, os.path.join(a.out, 'fp_matrix.csv'))
    a_labels = [l for l, _ in A_MENU]

    lines = ['Breakouts per 100 games (rows: A policy; columns: B posture). A minimizes, B maximizes.', '',
             '| A policy | ' + ' | '.join(B_MENU) + ' |', '|---|' + '---|' * len(B_MENU)]
    for i, l in enumerate(a_labels):
        lines.append(f'| {l} | ' + ' | '.join(f'{100 * P[i, j]:.0f}' for j in range(len(B_MENU))) + ' |')

    rng = np.random.default_rng(2026)
    traj = []
    for name, rows in MENUS:
        Q = P[rows]
        v, x, y = minimax(Q)
        lines += ['', f'### {name}', '',
                  f'Minimax LP: value {100 * v:.1f} breakouts per 100. A mixes: {fmt_mix(x, [a_labels[r] for r in rows])}. '
                  f'B mixes: {fmt_mix(y, B_MENU)}.', '',
                  '| start | gap after 10 | 100 | 1,000 | final | value bounds at end | A empirical mix at end | '
                  'B empirical mix at end | switches in actual play, 2nd half |',
                  '|---|---|---|---|---|---|---|---|---|']
        starts = [('uniform counts', np.ones(len(rows)), np.ones(len(B_MENU)))]
        for k in range(4):
            starts.append((f'random history {k + 1}', rng.integers(0, 50, len(rows)) + 1e-3,
                           rng.integers(0, 50, len(B_MENU)) + 1e-3))
        for label, ia, ib in starts:
            h = fictitious_play(Q, a.iters, ia, ib)
            g = h['gap']
            lines.append(f"| {label} | {100 * g[9]:.1f} | {100 * g[99]:.1f} | {100 * g[999]:.1f} | {100 * g[-1]:.2f} | "
                         f"[{100 * h['lower'][-1]:.1f}, {100 * h['upper'][-1]:.1f}] | "
                         f"{fmt_mix(h['x'][-1], [a_labels[r] for r in rows])} | {fmt_mix(h['y'][-1], B_MENU)} |")
            late = h['plays'][len(h['plays']) // 2:]
            switches = sum(1 for p, q in zip(late, late[1:]) if p != q)
            lines[-1] += f' {switches} |'
            for t in (1, 2, 5, 10, 20, 50, 100, 200, 500, 1000, 2000, 5000, 10000, 20000):
                if t <= a.iters:
                    traj.append(dict(menu=name, start=label, t=t, gap=g[t - 1], upper=h['upper'][t - 1],
                                     lower=h['lower'][t - 1], switches_total=switches))
    with open(os.path.join(a.out, 'fp_trajectories.csv'), 'w', newline='') as fh:
        w = csv.DictWriter(fh, fieldnames=list(traj[0]))
        w.writeheader()
        w.writerows(traj)
    text = '\n'.join(lines)
    print(text)
    with open(os.path.join(a.out, 'fp_tables.md'), 'w') as fh:
        fh.write(text + '\n')


if __name__ == '__main__':
    main()
