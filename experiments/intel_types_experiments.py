"""
Workshop 2: Country A's type as intelligence quality (wargame/intel_types.py).

Five types w = 0, 0.25, 0.5, 0.75, 1 (A's stock estimate mixes the heat estimate with the
true stock), uniform prior, nested-logit choice (zeta = 10 for modes, 5 for targets).
For each type and each B treatment (told the type / prior only / Bayesian updating), report
breakouts, progress and stock removed, plus how fast B identifies the type.

    python3 experiments/intel_types_experiments.py [--seeds 1-100]

Writes results/intel_types.csv and results/intel_types_tables.md.
"""
import argparse
import csv
import os
import sys
from multiprocessing import Pool
from statistics import mean, median

sys.path.insert(0, os.path.join(os.path.dirname(__file__), '..'))
from wargame import intel_types as IT          # noqa: E402
from wargame.batch import parse_range          # noqa: E402

TREATMENTS = ('known', 'prior', 'bayes')


def run(job):
    seed, w, tr = job
    return IT.summarize(*IT.play(seed, w, tr))


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--seeds', default='1-100')
    ap.add_argument('--workers', type=int, default=4)
    ap.add_argument('--out', default=os.path.join(os.path.dirname(__file__), '..', 'results'))
    a = ap.parse_args()
    seeds = parse_range(a.seeds)
    jobs = [(s, w, tr) for tr in TREATMENTS for w in IT.DEFAULT_TYPES for s in seeds]
    with Pool(a.workers) as pool:
        rows = pool.map(run, jobs, chunksize=8)
    os.makedirs(a.out, exist_ok=True)
    with open(os.path.join(a.out, 'intel_types.csv'), 'w', newline='') as fh:
        wr = csv.DictWriter(fh, fieldnames=list(rows[0]))
        wr.writeheader()
        wr.writerows(rows)

    n = len(seeds)
    sel = lambda w, tr: [r for r in rows if r['w'] == w and r['treatment'] == tr]   # noqa: E731
    lines = [f'{n} seeds per type and treatment. Breakouts per 100 games.', '',
             '| type w (intel quality) | B told the type | B prior only | B learns (Bayes) | '
             'progress (Bayes) | removed (Bayes) |', '|---|---|---|---|---|---|']
    for w in IT.DEFAULT_TYPES:
        cells = [f"{100 * mean(r['breakout'] for r in sel(w, tr)):.0f}" for tr in TREATMENTS]
        rs = sel(w, 'bayes')
        lines.append(f"| {w:g} | " + ' | '.join(cells) +
                     f" | {mean(r['progress'] for r in rs):.0f} | {mean(r['removed'] for r in rs):.0f} |")
    lines += ['', 'Identification (B learns by Bayes rule; prior 0.2 on each type):', '',
              '| type w | belief on true type after round 1 | identified (>= 0.95) / 100 | '
              'median round, if identified | confidently wrong / 100 | final belief on true type |',
              '|---|---|---|---|---|---|']
    for w in IT.DEFAULT_TYPES:
        rs = sel(w, 'bayes')
        ident = [r['rounds_to_95'] for r in rs if r['rounds_to_95'] != 'none']
        wrong = sum(r['wrong_95_round'] != 'none' for r in rs)
        lines.append(f"| {w:g} | {mean(r['belief_true_r1'] for r in rs):.2f} | {100 * len(ident) / n:.0f} | "
                     f"{median(ident) if ident else '-'} | {100 * wrong / n:.0f} | "
                     f"{mean(r['belief_true_final'] for r in rs):.2f} |")
    text = '\n'.join(lines)
    print(text)
    with open(os.path.join(a.out, 'intel_types_tables.md'), 'w') as fh:
        fh.write(text + '\n')


if __name__ == '__main__':
    main()
