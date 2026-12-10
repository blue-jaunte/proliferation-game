"""
Report section 1: one round analysed in depth.

The state: seed 40, High-type A, start of round 7, report defaults, baseline B. B's LP predicts
the heat rule, so it ships every unit out of F2 (the hottest site) before A inspects it.
For that state this prints the true stock, A's heat estimate and the inspect/strike marginals
and blockade probability of: the heat rule of each type (zeta = 10), the one-round equilibrium
on A's heat estimate, and the one-round equilibrium on the true stock. It also gives B's
best-response progress against each, and plots the marginals by facility.

    python3 experiments/one_round_example.py [--seed 40 --type H --round 7]

Writes results/one_round_example.csv, results/one_round_example.md, results/one_round_example.png.
"""
import argparse
import copy
import csv
import os
import sys

sys.path.insert(0, os.path.join(os.path.dirname(__file__), '..'))
from wargame import engine as E, stage_game as SG          # noqa: E402

OUT = os.path.join(os.path.dirname(__file__), '..', 'results')


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--seed', type=int, default=40)
    ap.add_argument('--type', default='H')
    ap.add_argument('--round', type=int, default=7)
    ap.add_argument('--b_belief', default='bayes')
    ap.add_argument('--suffix', default='')
    ap.add_argument('--budget', type=float, default=None)
    ap.add_argument('--strike_cost', type=float, default=0.0)
    a = ap.parse_args()
    extra = {} if a.budget is None else {'budget': a.budget}
    g = E.new_game(dict(seed=a.seed, a_type=a.type, b_belief=a.b_belief, **extra))
    while g.t < a.round:
        E.step(g)
    p = g.params
    need = p['breakout_goal'] - g.cum_p
    m_hat = E.heat_estimate(g.M, g.h)

    def heat(phi):
        pr, _ = E.heat_rule_probs(p, m_hat, phi, g.actions, zeta=p['zeta'])
        pi, atk = E.marginals(g.actions, pr)
        return pi, atk, pr[-1]

    pols = {
        'Heat rule, Low type': heat(p['phi_low']),
        'Heat rule, High type': heat(p['phi_high']),
    }
    for name, mm in (('Equilibrium on heat estimate', m_hat), ('Equilibrium on true stock', g.m)):
        sol = SG.solve_stage(p, mm, g.t, strike_cost=a.strike_cost)
        pols[name] = (sol.pi, sol.atk, sol.beta)

    # What B actually did this round (it plans against the heat rule)
    g2 = copy.deepcopy(g)
    rec = E.step(g2)
    out = [0.0] * E.N
    for i in range(E.N):
        out[i] = g.m[i] - rec['n_open'][i] - rec['n_covert'][i] - rec['s_idle'][i] - rec['n_deep'][i]

    rows, summary = [], []
    for name, (pi, atk, beta) in pols.items():
        br = SG.b_best_response(p, g.m, g.t, pi, atk, beta, need=need)
        summary.append((name, sum(pi) / 3, sum(atk), beta, br['progress'], br['value']))
        for i in range(E.N):
            rows.append(dict(policy=name, facility=i + 1, true_stock=round(g.m[i], 2), heat=round(g.h[i], 2),
                             heat_estimate=round(m_hat[i], 2), b_ships_out=round(out[i], 2),
                             inspect_marginal=round(pi[i], 4), strike_prob=round(atk[i], 4),
                             blockade_prob=round(beta, 4), b_br_progress=round(br['progress'], 2)))
    os.makedirs(OUT, exist_ok=True)
    with open(os.path.join(OUT, f'one_round_example{a.suffix}.csv'), 'w', newline='') as fh:
        w = csv.DictWriter(fh, fieldnames=list(rows[0]))
        w.writeheader()
        w.writerows(rows)

    md = [f'# One round in depth: seed {a.seed}, {a.type}-type A, start of round {a.round}\n',
          f'B has {g.cum_p:.0f} progress and {g.M:.0f} units of stock. B plans against the heat rule; '
          f'this round A actually played **{rec["action"]}** and removed {rec["seized"] + rec["destroyed"]:.1f}.\n',
          '| Facility | True stock | Heat | A\'s heat estimate | B ships out this round |', '|---|---|---|---|---|']
    for i in range(E.N):
        md.append(f'| F{i + 1} | {g.m[i]:.0f} | {g.h[i]:.1f} | {m_hat[i]:.0f} | {out[i]:.0f} |')
    md += ['', 'A\'s marginals (inspection probability / strike probability) by facility:', '',
           '| A policy | ' + ' | '.join(f'F{i + 1}' for i in range(E.N)) + ' | Blockade |',
           '|---|' + '---|' * (E.N + 1)]
    for name, (pi, atk, beta) in pols.items():
        md.append(f'| {name} | ' + ' | '.join(f'{pi[i]:.2f} / {atk[i]:.2f}' for i in range(E.N)) + f' | {beta:.2f} |')
    md += ['', 'B\'s best response to each (B knows A\'s mix):', '',
           '| A policy | P(inspect) | P(strike) | P(blockade) | B best-response progress | B payoff |', '|---|---|---|---|---|---|']
    for name, pin, pst, pb, prog, val in summary:
        md.append(f'| {name} | {pin:.2f} | {pst:.2f} | {pb:.2f} | {prog:.1f} | {val:.1f} |')
    open(os.path.join(OUT, f'one_round_example{a.suffix}.md'), 'w').write('\n'.join(md) + '\n')
    print('\n'.join(md))

    import matplotlib
    matplotlib.use('Agg')
    import matplotlib.pyplot as plt
    fig, axes = plt.subplots(2, 1, figsize=(9, 6.5), sharex=True)
    x = list(range(1, E.N + 1))
    ax = axes[0]
    ax.bar([i - 0.2 for i in x], g.m, 0.4, label='True stock', color='#4f6bff')
    ax.bar([i + 0.2 for i in x], m_hat, 0.4, label='A\'s heat estimate', color='#ffb547')
    ax.plot(x, out, 'v', color='#ff3d7f', label='B ships out this round')
    ax.set_ylabel('Units'); ax.legend(frameon=False); ax.set_title(f'Seed {a.seed}, round {a.round}: where the stock is vs where the heat points')
    ax = axes[1]
    wdt = 0.2
    colors = ['#9aa3c7', '#5b6694', '#2fe0c2', '#127a68']
    for j, (name, (pi, atk, beta)) in enumerate(pols.items()):
        xs = [i + (j - 1.5) * wdt for i in x]
        ax.bar(xs, pi, wdt, color=colors[j], label=name)
        ax.bar(xs, atk, wdt, bottom=pi, color=colors[j], alpha=0.45, hatch='//')
    ax.set_ylabel('Inspect (solid) + strike (hatched)'); ax.set_xticks(x); ax.set_xticklabels([f'F{i}' for i in x])
    ax.legend(frameon=False, fontsize=8, ncol=2)
    fig.tight_layout()
    fig.savefig(os.path.join(OUT, f'one_round_example{a.suffix}.png'), dpi=160)


if __name__ == '__main__':
    main()
