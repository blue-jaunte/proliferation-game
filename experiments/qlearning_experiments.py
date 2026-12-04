"""
Workshop 2: who learns? Learners in the breakout Markov game (wargame/markov_game.py,
Lecture 18).

Four set-ups, each evaluated on held-out seeds:
  * neither learns:  the report's heat-rule A against B's baseline posture
  * only A learns:   a Q-learning A (4 modes, including 'inspect_neighbors') vs baseline B
  * only B learns:   a Q-learning B (4 postures) against the heat-rule A
  * both learn:      A and B learn against each other
for two learning rules: naive independent Q-learning and decentralized Q-learning.

Then the exploitability test from the lecture, for the "both learn" pair: freeze each learned
policy (naive: greedy; decentralized: averaged mix), train a fresh Q-learner as a best
response to it, and evaluate.

Payoff = B's progress plus 250 on breakout (A gets the negative). A is the High type.

    python3 experiments/qlearning_experiments.py [--episodes 6000] [--br-episodes 3000] [--runs 3]

Writes results/qlearning.csv, results/qlearning_curves.csv and results/qlearning_tables.md.
"""
import argparse
import csv
import os
import sys
from multiprocessing import Pool
from statistics import mean, pstdev

sys.path.insert(0, os.path.join(os.path.dirname(__file__), '..'))
from wargame import markov_game as MG              # noqa: E402

EVAL_SEEDS = range(100001, 100201)
NA, NB = len(MG.A_MODES), len(MG.B_POSTURES)


def make(rule, n):
    return MG.NaiveQ(n) if rule == 'naive' else MG.DecentralizedQ(n)


def learned(learner, n):
    return MG.freeze(learner, n)


def row(setup, rule, run, res, **extra):
    r = dict(setup=setup, rule=rule, run=run, b_payoff=res['payoff'], breakouts=res['breakouts'])
    r.update({f'A_{k}': v for k, v in res['a_use'].items()})
    r.update({f'B_{k}': v for k, v in res['b_use'].items()})
    r.update(extra)
    return r


def job(spec):
    rule, run, episodes, br_eps = spec
    seed0 = 10000 * (run + 1)
    rows, curves = [], []
    if rule == 'none':
        rows.append(row('neither learns', '-', run, MG.evaluate(MG.HeatRuleA(), MG.fixed_b(), EVAL_SEEDS)))
        return rows, curves

    # Only A learns, against B's baseline posture
    a = make(rule, NA)
    MG.train(a, MG.fixed_b(), episodes, seed0=seed0, rng_seed=run, log_every=episodes)
    rows.append(row('only A learns', rule, run, MG.evaluate(learned(a, NA), MG.fixed_b(), EVAL_SEEDS)))

    # Only B learns, against the heat-rule A
    b = make(rule, NB)
    MG.train(MG.HeatRuleA(), b, episodes, seed0=seed0, rng_seed=run, log_every=episodes)
    rows.append(row('only B learns', rule, run, MG.evaluate(MG.HeatRuleA(), learned(b, NB), EVAL_SEEDS)))

    # Both learn
    a, b = make(rule, NA), make(rule, NB)
    curve = MG.train(a, b, episodes, seed0=seed0, rng_seed=run, log_every=250)
    curves += [dict(rule=rule, run=run, episodes=e, mean_b_payoff=p, breakout_rate=br) for e, p, br in curve]
    fa, fb = learned(a, NA), learned(b, NB)
    rows.append(row('both learn', rule, run, MG.evaluate(fa, fb, EVAL_SEEDS)))

    # Exploitability of the learned pair: a fresh learner best-responds to each frozen policy
    br_b = MG.NaiveQ(NB)
    MG.train(fa, br_b, br_eps, seed0=50000 + 7919 * run, rng_seed=run + 99, log_every=br_eps)
    rows.append(row('B best-responds to learned A', rule, run, MG.evaluate(fa, learned(br_b, NB), EVAL_SEEDS)))
    br_a = MG.NaiveQ(NA)
    MG.train(br_a, fb, br_eps, seed0=60000 + 7919 * run, rng_seed=run + 199, log_every=br_eps)
    rows.append(row('A best-responds to learned B', rule, run, MG.evaluate(learned(br_a, NA), fb, EVAL_SEEDS)))
    return rows, curves


SETUPS = ('neither learns', 'only A learns', 'only B learns', 'both learn',
          'B best-responds to learned A', 'A best-responds to learned B')


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--episodes', type=int, default=6000)
    ap.add_argument('--br-episodes', type=int, default=3000)
    ap.add_argument('--runs', type=int, default=3)
    ap.add_argument('--workers', type=int, default=4)
    ap.add_argument('--out', default=os.path.join(os.path.dirname(__file__), '..', 'results'))
    a = ap.parse_args()
    specs = [(r, k, a.episodes, a.br_episodes) for r in ('naive', 'decentralized') for k in range(a.runs)]
    specs.append(('none', 0, 0, 0))
    with Pool(a.workers) as pool:
        out = pool.map(job, specs, chunksize=1)
    rows = [r for rs, _ in out for r in rs]
    curves = [c for _, cs in out for c in cs]
    os.makedirs(a.out, exist_ok=True)
    for name, data in (('qlearning.csv', rows), ('qlearning_curves.csv', curves)):
        if not data:
            continue
        with open(os.path.join(a.out, name), 'w', newline='') as fh:
            w = csv.DictWriter(fh, fieldnames=list(data[0]))
            w.writeheader()
            w.writerows(data)

    def ms(xs, scale=1.0):
        xs = [scale * x for x in xs]
        return f'{mean(xs):.0f} ± {pstdev(xs):.0f}' if len(xs) > 1 else f'{mean(xs):.0f}'

    lines = [f'Training: {a.episodes} games per learner per run, {a.runs} runs; best responses: '
             f'{a.br_episodes} games; evaluation on {len(EVAL_SEEDS)} held-out seeds; mean ± sd over runs. '
             'Payoff = B progress + 250 on breakout. A is the High type.', '',
             '| set-up | rule | breakouts / 100 | B payoff | A: inspect / strike / blockade / neighbors (%) | '
             'B: baseline / rush / stealth / cautious (%) |', '|---|---|---|---|---|---|']
    for setup in SETUPS:
        for rule in ('-', 'naive', 'decentralized'):
            rs = [r for r in rows if r['setup'] == setup and r['rule'] == rule]
            if not rs:
                continue
            au = ' / '.join(f"{100 * mean(r['A_' + m] for r in rs):.0f}" for m in MG.A_MODES)
            bu = ' / '.join(f"{100 * mean(r['B_' + p] for r in rs):.0f}" for p in MG.B_POSTURES)
            lines.append(f"| {setup} | {rule} | {ms([r['breakouts'] for r in rs], 100)} | "
                         f"{ms([r['b_payoff'] for r in rs])} | {au} | {bu} |")
    lines += ['', 'Learning curve when both learn (B payoff per 250-game block, mean over runs):', '',
              '| games | naive | decentralized |', '|---|---|---|']
    eps = sorted({c['episodes'] for c in curves})
    for e in (eps[::4] + ([eps[-1]] if (len(eps) - 1) % 4 else [])) if eps else []:
        cells = [f"{mean(c['mean_b_payoff'] for c in curves if c['rule'] == r and c['episodes'] == e):.0f}"
                 for r in ('naive', 'decentralized')]
        lines.append(f'| {e} | ' + ' | '.join(cells) + ' |')
    text = '\n'.join(lines)
    print(text)
    with open(os.path.join(a.out, 'qlearning_tables.md'), 'w') as fh:
        fh.write(text + '\n')


if __name__ == '__main__':
    main()
