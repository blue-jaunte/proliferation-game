"""
Workshop 2 report reruns with a single A: the report's High type (phi = 0.7) and a B that knows
it (b_belief = known, no Bayes updates). Python engine (matches the site game by game).

  2. Exploitability by round (rounds 5/10/15/20): heat rule (zeta 10) vs the one-round
     equilibrium on the heat estimate and on the true stock, at states from single-A games.
  3. Fictitious play on the doctrine menu (always inspect / strike / blockade + heat rule)
     against the 5 B postures, with minimax and FP from the same 5 starting histories.

    python3 experiments/single_a_reruns.py [--seeds 1-100] [--workers 4]

Writes results/exploitability_single.md and results/fp_doctrine_single.md (+ .csv).
"""
import argparse
import csv
import os
import sys
from multiprocessing import Pool
from statistics import mean

import numpy as np

sys.path.insert(0, os.path.join(os.path.dirname(__file__), '..'))
from wargame import engine as E, stage_game as SG                  # noqa: E402
from wargame.batch import parse_range                              # noqa: E402
from wargame.fictitious_play import fictitious_play, minimax       # noqa: E402
from wargame.postures import POSTURES                              # noqa: E402

OUT = os.path.join(os.path.dirname(__file__), '..', 'results')
SINGLE = dict(a_type='H', b_belief='known')
STRIKE_COST = 0.0
SUFFIX = '_single'
ROUNDS = (5, 10, 15, 20)
B_MENU = ['baseline', 'rush', 'stealth', 'cautious', 'stash_surge']
A_ROWS = ['always inspect', 'always strike', 'always blockade', 'heat rule (single A, High)']


def only_mode(kind):
    def policy(ctx):
        g = ctx.game
        _, vals = E.heat_rule_probs(g.params, ctx.m_hat, g.phi(), g.actions)
        idx = [i for i, a in enumerate(g.actions) if a.kind == kind]
        best = max(idx, key=lambda i: vals[i])
        return [1.0 * (i == best) for i in range(len(g.actions))]
    return policy


def exploit_seed(seed):
    rows = []
    g = E.new_game(dict(seed=seed, **SINGLE))
    p = g.params
    while not g.done:
        if g.t in ROUNDS:
            need = p['breakout_goal'] - g.cum_p
            m_hat = E.heat_estimate(g.M, g.h)
            pr, _ = E.heat_rule_probs(p, m_hat, p['phi_high'], g.actions, zeta=10)
            pi, atk = E.marginals(g.actions, pr)
            pols = {'heat rule (zeta 10)': (pi, atk, pr[-1])}
            for name, mm in (('equilibrium on heat estimate', m_hat), ('equilibrium on true stock', g.m)):
                sol = SG.solve_stage(p, mm, g.t, strike_cost=STRIKE_COST)
                pols[name] = (sol.pi, sol.atk, sol.beta)
            for name, (pi, atk, beta) in pols.items():
                br = SG.b_best_response(p, g.m, g.t, pi, atk, beta, need=need)
                rows.append(dict(seed=seed, round=g.t, policy=name, cap_slack=int(need > p['alpha_open'] * p['budget']),
                                 b_progress=br['progress'], b_value=br['value']))
        E.step(g)
    return rows


def fp_cell(job):
    i, j, seed = job
    params = dict(seed=seed, **SINGLE)
    posture = POSTURES[B_MENU[j]]
    pol = [only_mode('inspect'), only_mode('facility'), only_mode('blockade'), None][i]
    g = E.play(params, a_policy=pol, b_posture=posture)
    return i, j, int(g.cum_p >= g.params['breakout_goal']), g.cum_p


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--seeds', default='1-100')
    ap.add_argument('--workers', type=int, default=4)
    ap.add_argument('--budget', type=float, default=None)
    ap.add_argument('--strike_cost', type=float, default=0.0)
    ap.add_argument('--suffix', default='_single')
    a = ap.parse_args()
    global STRIKE_COST, SUFFIX
    STRIKE_COST, SUFFIX = a.strike_cost, a.suffix
    if a.budget is not None:
        SINGLE['budget'] = a.budget
    seeds = parse_range(a.seeds)
    with Pool(a.workers) as pool:
        ex = [r for rows in pool.map(exploit_seed, seeds) for r in rows]
        cells = pool.map(fp_cell, [(i, j, s) for i in range(4) for j in range(5) for s in seeds])

    pols = list(dict.fromkeys(r['policy'] for r in ex))
    L = ['# Exploitability by round, single A (High type, B knows it)\n',
         f'B best-response progress per round, mean over states from heat-rule games (seeds {a.seeds}); only states where B\'s budget, not the goal, limits progress. Lower is better for A.\n',
         '| A policy | ' + ' | '.join(f'round {t}' for t in ROUNDS) + ' |', '|---|' + '---|' * len(ROUNDS)]
    for pol in pols:
        cells_t = []
        for t in ROUNDS:
            xs = [r['b_progress'] for r in ex if r['policy'] == pol and r['round'] == t and r['cap_slack']]
            cells_t.append(f'{mean(xs):.1f}' if xs else '-')
        L.append(f'| {pol} | ' + ' | '.join(cells_t) + ' |')
    n = {t: len([r for r in ex if r['policy'] == pols[0] and r['round'] == t and r['cap_slack']]) for t in ROUNDS}
    L.append(f'\nStates per round: {n}')
    open(os.path.join(OUT, f'exploitability{SUFFIX}.md'), 'w').write('\n'.join(L) + '\n')
    print('\n'.join(L))

    P = np.zeros((4, 5)); prog = np.zeros((4, 5))
    for i, j, b, c in cells:
        P[i, j] += b / len(seeds); prog[i, j] += c / len(seeds)
    with open(os.path.join(OUT, f'fp_doctrine{SUFFIX}.csv'), 'w', newline='') as fh:
        w = csv.writer(fh)
        w.writerow(['a_policy', 'b_posture', 'breakout_rate', 'mean_progress', 'games'])
        for i in range(4):
            for j in range(5):
                w.writerow([A_ROWS[i], B_MENU[j], round(P[i, j], 4), round(prog[i, j], 2), len(seeds)])
    v, x, y = minimax(P)
    L = ['# Fictitious play on the doctrine menu, single A (High type, B knows it)\n',
         f'Breakouts per 100 (seeds {a.seeds}). A minimizes, B maximizes.\n',
         '| A policy | ' + ' | '.join(B_MENU) + ' |', '|---|' + '---|' * 5]
    for i in range(4):
        L.append(f'| {A_ROWS[i]} | ' + ' | '.join(f'{100 * P[i, j]:.0f}' for j in range(5)) + ' |')
    fm = lambda z, lab: ', '.join(f'{lab[k]} {100 * z[k]:.0f}%' for k in range(len(z)) if z[k] > 0.005)
    L += ['', f'Minimax LP: value {100 * v:.1f} breakouts per 100. A mixes: {fm(x, A_ROWS)}. B mixes: {fm(y, B_MENU)}.', '',
          '| start | gap after 10 | 100 | 1,000 | 20,000 | A empirical mix | B empirical mix |', '|---|---|---|---|---|---|---|']
    rng = np.random.default_rng(2026)
    starts = [('uniform counts', np.ones(4), np.ones(5))]
    for k in range(4):
        starts.append((f'random history {k + 1}', rng.integers(0, 50, 4) + 1e-3, rng.integers(0, 50, 5) + 1e-3))
    for lab, ia, ib in starts:
        h = fictitious_play(P, 20000, ia, ib)
        g = h['gap']
        L.append(f"| {lab} | {100 * g[9]:.1f} | {100 * g[99]:.1f} | {100 * g[999]:.1f} | {100 * g[-1]:.2f} | {fm(h['x'][-1], A_ROWS)} | {fm(h['y'][-1], B_MENU)} |")
    open(os.path.join(OUT, f'fp_doctrine{SUFFIX}.md'), 'w').write('\n'.join(L) + '\n')
    print('\n'.join(L))


if __name__ == '__main__':
    main()
