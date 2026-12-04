"""
Workshop 2: the one-round game (wargame/stage_game.py).

1. Exploitability of A's heat rule, one round at a time. Take the states that real games
   reach at rounds 5, 10, 15 and 20 (report defaults, baseline B, 100 seeds, Low and High A),
   and compare B's best-response payoff and progress against several A policies:
   the heat rule of each type (zeta = 10 and greedy), the stage equilibrium solved on A's heat
   estimate, and the stage equilibrium solved on the true stock (full information).
2. The stage equilibrium as a policy in the full 20-round game, with B unaware of the switch
   (B still predicts the heat rule) and with B aware (B predicts the equilibrium mix), and
   with a cost per strike charged to A.

    python3 experiments/stage_game_experiments.py [--seeds 1-100]

Writes results/stage_exploitability.csv and results/stage_dynamic.csv and prints tables.
"""
import argparse
import csv
import math
import os
import sys
from collections import defaultdict
from statistics import mean

sys.path.insert(0, os.path.join(os.path.dirname(__file__), '..'))
from wargame import engine as E, stage_game as SG          # noqa: E402
from wargame.batch import parse_range                       # noqa: E402
from wargame.metrics import summarize                       # noqa: E402

ROUNDS = (5, 10, 15, 20)


def heat_marginals(p, g, phi, zeta):
    m_hat = E.heat_estimate(g.M, g.h)
    pr, _ = E.heat_rule_probs(p, m_hat, phi, g.actions, zeta=zeta)
    pi, atk = E.marginals(g.actions, pr)
    return pi, atk, pr[-1]


def exploitability(seeds):
    rows = []
    for seed in seeds:
        for typ in ('L', 'H'):
            g = E.new_game(dict(seed=seed, a_type=typ))
            p = g.params
            while not g.done:
                if g.t in ROUNDS:
                    need = p['breakout_goal'] - g.cum_p
                    m_hat = E.heat_estimate(g.M, g.h)
                    policies = {
                        'heat_L_zeta10': heat_marginals(p, g, p['phi_low'], 10),
                        'heat_H_zeta10': heat_marginals(p, g, p['phi_high'], 10),
                        'heat_L_greedy': heat_marginals(p, g, p['phi_low'], 0),
                        'heat_H_greedy': heat_marginals(p, g, p['phi_high'], 0),
                    }
                    for name, mm in (('eq_heat_estimate', m_hat), ('eq_full_info', g.m)):
                        sol = SG.solve_stage(p, mm, g.t)
                        policies[name] = (sol.pi, sol.atk, sol.beta)
                    for name, (pi, atk, beta) in policies.items():
                        br = SG.b_best_response(p, g.m, g.t, pi, atk, beta, need=need)
                        rows.append(dict(seed=seed, path_type=typ, round=g.t, policy=name,
                                         cap_slack=int(need > p['alpha_open'] * p['budget']),
                                         b_value=round(br['value'], 4), b_progress=round(br['progress'], 4)))
                E.step(g)
    return rows


def dynamic(seeds):
    rows = []
    variants = {
        'heat_rule (report)': dict(a_policy=None, b_predict=None, types=('L', 'H')),
        'stage_eq_heat, B unaware': dict(a_policy=SG.equilibrium_policy(False), b_predict=None, types=('L',)),
        'stage_eq_heat, B aware': dict(a_policy=SG.equilibrium_policy(False),
                                       b_predict=SG.equilibrium_policy(False), types=('L',)),
        'stage_eq_full_info, B unaware': dict(a_policy=SG.equilibrium_policy(True), b_predict=None, types=('L',)),
    }
    # A strike is free in the report's model. Charging A for each strike (in B-payoff units)
    # shows how much of the equilibrium's advantage comes from strikes.
    for cost in (10, 25, 50, 100):
        variants[f'stage_eq_heat, strike cost {cost}'] = dict(
            a_policy=SG.equilibrium_policy(False, cost), b_predict=None, types=('L',))
    for name, v in variants.items():
        for seed in seeds:
            for typ in v['types']:
                g = E.play(dict(seed=seed, a_type=typ), a_policy=v['a_policy'], b_predict=v['b_predict'])
                rows.append(dict(summarize(g), variant=name))
    return rows


def write(rows, path):
    os.makedirs(os.path.dirname(path), exist_ok=True)
    with open(path, 'w', newline='') as fh:
        w = csv.DictWriter(fh, fieldnames=list(rows[0]))
        w.writeheader()
        w.writerows(rows)


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--seeds', default='1-100')
    ap.add_argument('--out', default=os.path.join(os.path.dirname(__file__), '..', 'results'))
    a = ap.parse_args()
    seeds = parse_range(a.seeds)

    ex = exploitability(seeds)
    write(ex, os.path.join(a.out, 'stage_exploitability.csv'))
    print('B best-response progress per round (mean over states; lower is better for A)\n')
    pols = list(dict.fromkeys(r['policy'] for r in ex))
    print('| A policy | ' + ' | '.join(f'round {t}' for t in ROUNDS) + ' |')
    print('|---|' + '---|' * len(ROUNDS))
    for pol in pols:
        cells = []
        for t in ROUNDS:
            xs = [r['b_progress'] for r in ex if r['policy'] == pol and r['round'] == t and r['cap_slack']]
            cells.append(f'{mean(xs):.1f}' if xs else '-')
        print(f'| {pol} | ' + ' | '.join(cells) + ' |')
    n = {t: len([r for r in ex if r['policy'] == pols[0] and r['round'] == t and r['cap_slack']]) for t in ROUNDS}
    print('\nstates per round (cap slack):', n)

    dy = dynamic(seeds)
    write(dy, os.path.join(a.out, 'stage_dynamic.csv'))
    print('\nFull 20-round game, baseline B\n')
    print('| A policy | games | breakouts / 100 | mean progress | removed | inspect / strike / blockade rounds |')
    print('|---|---|---|---|---|---|')
    by = defaultdict(list)
    for r in dy:
        by[(r['variant'], r['a_type'])].append(r)
    for (var, typ), rs in by.items():
        label = f'{var} [{typ}]' if var.startswith('heat_rule') else var
        print(f"| {label} | {len(rs)} | {100 * mean(r['breakout'] for r in rs):.0f} | "
              f"{mean(r['progress'] for r in rs):.0f} | "
              f"{mean(r['seized'] + r['destroyed'] for r in rs):.0f} | "
              f"{mean(r['inspect_rounds'] for r in rs):.1f} / {mean(r['strike_rounds'] for r in rs):.1f} / "
              f"{mean(r['blockade_rounds'] for r in rs):.1f} |")


if __name__ == '__main__':
    main()
