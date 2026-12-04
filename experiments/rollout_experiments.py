"""
Workshop 2: rollout of A's heat rule (wargame/rollout.py).

Compares the report's heat rule with rollout policies that simulate the rest of the game
from A's heat estimate ('estimate') or from the true state ('full_info'), with K simulated
futures per candidate. Also tests model misspecification: A's simulations assume B's
baseline LP while the real B plays 'rush'.

    python3 experiments/rollout_experiments.py [--seeds 1-100] [--workers 4]

Writes results/rollout.csv and results/rollout_tables.md.
"""
import argparse
import csv
import os
import sys
from multiprocessing import Pool
from statistics import mean

sys.path.insert(0, os.path.join(os.path.dirname(__file__), '..'))
from wargame import engine as E                    # noqa: E402
from wargame.batch import parse_range              # noqa: E402
from wargame.metrics import summarize              # noqa: E402
from wargame.postures import POSTURES              # noqa: E402
from wargame.rollout import rollout_policy         # noqa: E402

VARIANTS = [
    # (label, (simulated state, K) or None for the heat rule, true B posture)
    ('heat rule (report)', None, 'baseline'),
    ('rollout, estimate, K=1', ('estimate', 1), 'baseline'),
    ('rollout, estimate, K=3', ('estimate', 3), 'baseline'),
    ('rollout, full info, K=3', ('full_info', 3), 'baseline'),
    ('heat rule (report)', None, 'rush'),
    ('rollout, estimate, K=3', ('estimate', 3), 'rush'),
]


def run_one(job):
    label, spec, posture, seed, typ = job
    # A's simulations always assume B's baseline LP, whatever the real B does
    pol = None if spec is None else rollout_policy(spec[1], spec[0], seed=seed)
    g = E.play(dict(seed=seed, a_type=typ), a_policy=pol, b_posture=POSTURES[posture])
    return dict(summarize(g), variant=label, true_b=posture)


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--seeds', default='1-100')
    ap.add_argument('--workers', type=int, default=4)
    ap.add_argument('--out', default=os.path.join(os.path.dirname(__file__), '..', 'results'))
    a = ap.parse_args()
    seeds = parse_range(a.seeds)
    jobs = [(lab, spec, po, s, t) for lab, spec, po in VARIANTS for t in ('L', 'H') for s in seeds]
    with Pool(a.workers) as pool:
        rows = pool.map(run_one, jobs, chunksize=4)
    os.makedirs(a.out, exist_ok=True)
    with open(os.path.join(a.out, 'rollout.csv'), 'w', newline='') as fh:
        w = csv.DictWriter(fh, fieldnames=list(rows[0]))
        w.writeheader()
        w.writerows(rows)
    lines = ['| true B | A policy | breakouts / 100 (Low) | (High) | mean progress | removed | '
             'inspect / strike / blockade rounds |', '|---|---|---|---|---|---|---|']
    for lab, _, po in VARIANTS:
        rs = [r for r in rows if r['variant'] == lab and r['true_b'] == po]
        bl = 100 * mean(r['breakout'] for r in rs if r['a_type'] == 'L')
        bh = 100 * mean(r['breakout'] for r in rs if r['a_type'] == 'H')
        lines.append(f"| {po} | {lab} | {bl:.0f} | {bh:.0f} | {mean(r['progress'] for r in rs):.0f} | "
                     f"{mean(r['seized'] + r['destroyed'] for r in rs):.0f} | "
                     f"{mean(r['inspect_rounds'] for r in rs):.1f} / {mean(r['strike_rounds'] for r in rs):.1f} / "
                     f"{mean(r['blockade_rounds'] for r in rs):.1f} |")
    text = '\n'.join(lines)
    print(text)
    with open(os.path.join(a.out, 'rollout_tables.md'), 'w') as fh:
        fh.write(text + '\n')


if __name__ == '__main__':
    main()
