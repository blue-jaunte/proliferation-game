"""Fictitious play on a cost-aware doctrine menu (strike cost 100, budget 100, single A).
Payoff = A's cost per game = 1000 x breakout + B's final progress + strike_cost x A's strikes
(the same cost rollout uses). "Always strike" is replaced by Brad's two threshold doctrines: strike the hottest site
if any site's heat is over 40 (or 80), otherwise inspect. Otherwise these inspect.

    python3 experiments/fp_strikecost_v2.py [--seeds 1-100] [--workers 4]
Writes results/fp_doctrine_strikecost_v2.{md,csv}.
"""
import argparse, csv, os, sys
from multiprocessing import Pool
import numpy as np
sys.path.insert(0, os.path.join(os.path.dirname(__file__), '..'))
from wargame import engine as E, stage_game as SG                                    # noqa: E402
from wargame.batch import parse_range                              # noqa: E402
from wargame.fictitious_play import fictitious_play, minimax       # noqa: E402
from wargame.postures import POSTURES                              # noqa: E402

OUT = os.path.join(os.path.dirname(__file__), '..', 'results')
PARAMS = dict(a_type='H', b_belief='known', budget=100)
STRIKE_COST = 100.0
B_MENU = ['baseline', 'rush', 'stealth', 'cautious', 'stash_surge']
A_ROWS = ['always inspect', 'strike if heat > 40', 'strike if heat > 80', 'always blockade', 'heat rule', 'one-round equilibrium']


def best_of(ctx, kind):
    g = ctx.game
    _, vals = E.heat_rule_probs(g.params, ctx.m_hat, g.phi(), g.actions)
    idx = [i for i, a in enumerate(g.actions) if a.kind == kind]
    best = max(idx, key=lambda i: vals[i])
    return [1.0 * (i == best) for i in range(len(g.actions))]


def mode(kind):
    return lambda ctx: best_of(ctx, kind)


def strike_in(rounds):
    return lambda ctx: best_of(ctx, 'facility' if ctx.game.t in rounds else 'inspect')


def threshold(x):
    # Brad's doctrine: strike the hottest site if any site's heat is over x, otherwise inspect
    def pol(ctx):
        g = ctx.game
        if max(g.h) <= x:
            return best_of(ctx, 'inspect')
        hot = max(range(len(g.h)), key=lambda i: g.h[i])
        return [1.0 * (a.kind == 'facility' and a.id == hot + 1) for a in g.actions]
    return pol


POLS = [mode('inspect'), threshold(40), threshold(80), mode('blockade'), None, SG.equilibrium_policy(strike_cost=STRIKE_COST)]


def cell(job):
    i, j, seed = job
    g = E.play(dict(seed=seed, **PARAMS), a_policy=POLS[i], b_posture=POSTURES[B_MENU[j]])
    bo = int(g.cum_p >= g.params['breakout_goal'])
    ns = sum(1 for r in g.history if r['kind'] == 'facility')
    return i, j, bo, g.cum_p, ns


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--seeds', default='1-100')
    ap.add_argument('--workers', type=int, default=4)
    a = ap.parse_args()
    seeds = parse_range(a.seeds); n = len(seeds)
    nA, nB = len(A_ROWS), len(B_MENU)
    with Pool(a.workers) as pool:
        cells = pool.map(cell, [(i, j, s) for i in range(nA) for j in range(nB) for s in seeds])
    BO = np.zeros((nA, nB)); PR = np.zeros((nA, nB)); ST = np.zeros((nA, nB))
    for i, j, bo, pr, ns in cells:
        BO[i, j] += bo / n; PR[i, j] += pr / n; ST[i, j] += ns / n
    C = 1000 * BO + PR + STRIKE_COST * ST
    with open(os.path.join(OUT, 'fp_doctrine_strikecost_v2.csv'), 'w', newline='') as fh:
        w = csv.writer(fh)
        w.writerow(['a_policy', 'b_posture', 'cost', 'breakout_rate', 'mean_progress', 'strikes', 'games'])
        for i in range(nA):
            for j in range(nB):
                w.writerow([A_ROWS[i], B_MENU[j], round(C[i, j], 2), round(BO[i, j], 4), round(PR[i, j], 2), round(ST[i, j], 3), n])
    fm = lambda z, lab: ', '.join(f'{lab[k]} {100 * z[k]:.0f}%' for k in range(len(z)) if z[k] > 0.005)
    tab = lambda M, f: ['| A policy | ' + ' | '.join(B_MENU) + ' |', '|---|' + '---|' * nB] + \
        [f'| {A_ROWS[i]} | ' + ' | '.join(f(M[i, j]) for j in range(nB)) + ' |' for i in range(nA)]
    L = ['# Fictitious play on a cost-aware doctrine menu (budget 100, strike cost 100, single A)\n',
         f'Payoff: A\'s cost per game = 1000 x breakout + B\'s final progress + 100 x strikes (seeds {a.seeds}). A minimizes, B maximizes.',
         '"Always strike" is replaced by two threshold doctrines: strike the hottest site if any site\'s heat is over X (40 or 80), otherwise inspect (heat-rule inspection). In heat-rule games the hottest site\'s heat has median 30, 75th percentile 46, 90th percentile 66, max 110. One-round equilibrium: the stage LP with the strike cost, every round.\n',
         '## A\'s cost per game\n'] + tab(C, lambda z: f'{z:,.0f}') + \
        ['', '## Breakouts per 100\n'] + tab(BO, lambda z: f'{100 * z:.0f}') + \
        ['', '## Strikes per game\n'] + tab(ST, lambda z: f'{z:.1f}')
    for title, rows in (('Doctrine menu (without the one-round equilibrium)', list(range(nA - 1))), ('Full menu (with the one-round equilibrium)', list(range(nA)))):
        Cs, labs = C[rows], [A_ROWS[i] for i in rows]
        v, x, y = minimax(Cs)
        vb = float(x @ BO[rows] @ y)
        L += ['', f'## {title}\n', f'Minimax LP on cost: value {v:,.0f} per game. A mixes: {fm(x, labs)}. B mixes: {fm(y, B_MENU)}. Breakouts per 100 at that equilibrium: {100 * vb:.1f}.', '',
              '| start | gap after 10 | 100 | 1,000 | 20,000 | A empirical mix | B empirical mix |', '|---|---|---|---|---|---|---|']
        rng = np.random.default_rng(2026)
        starts = [('uniform counts', np.ones(len(rows)), np.ones(nB))]
        for k in range(4):
            starts.append((f'random history {k + 1}', rng.integers(0, 50, len(rows)) + 1e-3, rng.integers(0, 50, nB) + 1e-3))
        for lab, ia, ib in starts:
            h = fictitious_play(Cs, 20000, ia, ib)
            g = h['gap']
            L.append(f"| {lab} | {g[9]:.0f} | {g[99]:.0f} | {g[999]:.1f} | {g[-1]:.2f} | {fm(h['x'][-1], labs)} | {fm(h['y'][-1], B_MENU)} |")
    open(os.path.join(OUT, 'fp_doctrine_strikecost_v2.md'), 'w').write('\n'.join(L) + '\n')
    print('\n'.join(L))


if __name__ == '__main__':
    main()
