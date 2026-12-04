"""
Workshop 2: does the heat-rule inspector fall into a self-confirming trap (Lectures 13-15),
and does exploration (Thompson sampling, UCB) get it out?

Runs each A rule in wargame/learning_inspector.py against B's baseline posture and against a
'reserve' posture that deliberately keeps idle stock (invisible to heat) in the first half.

    python3 experiments/exploration_experiments.py [--seeds 1-100]

Writes results/exploration.csv and prints a table (also saved as results/exploration_tables.md).
"""
import argparse
import csv
import os
import sys
from statistics import mean

sys.path.insert(0, os.path.join(os.path.dirname(__file__), '..'))
from wargame.batch import parse_range                                     # noqa: E402
from wargame.learning_inspector import (RULES, blind_spot_share,          # noqa: E402
                                        inspection_regret, play_learning)
from wargame.metrics import summarize                                      # noqa: E402
from wargame.postures import POSTURES, rush                                # noqa: E402


def reserve(g, plan):
    """Research at half budget for the first half, leaving a hidden idle reserve; then rush."""
    if g.t <= g.params['rounds'] // 2:
        plan.budget = plan.budget / 2
    else:
        rush(g, plan)


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--seeds', default='1-100')
    ap.add_argument('--out', default=os.path.join(os.path.dirname(__file__), '..', 'results'))
    a = ap.parse_args()
    seeds = parse_range(a.seeds)
    rows = []
    for pname, po in (('baseline', POSTURES['baseline']), ('reserve', reserve)):
        for rule in RULES:
            for typ in ('L', 'H'):
                for s in seeds:
                    g = play_learning(dict(seed=s, a_type=typ), rule, po)
                    rows.append(dict(summarize(g), posture=pname, rule=rule,
                                     inspection_regret=round(sum(inspection_regret(g)), 3),
                                     blind_spot_share=round(blind_spot_share(g), 4)))
    os.makedirs(a.out, exist_ok=True)
    with open(os.path.join(a.out, 'exploration.csv'), 'w', newline='') as fh:
        w = csv.DictWriter(fh, fieldnames=list(rows[0]))
        w.writeheader()
        w.writerows(rows)
    lines = ['| B posture | A rule | breakouts / 100 (Low) | (High) | removed | inspection regret | '
             'stock invisible to heat |', '|---|---|---|---|---|---|---|']
    for pname in ('baseline', 'reserve'):
        for rule in RULES:
            rs = [r for r in rows if r['posture'] == pname and r['rule'] == rule]
            bl = sum(r['breakout'] for r in rs if r['a_type'] == 'L') * 100 / len(seeds)
            bh = sum(r['breakout'] for r in rs if r['a_type'] == 'H') * 100 / len(seeds)
            lines.append(f"| {pname} | {rule} | {bl:.0f} | {bh:.0f} | "
                         f"{mean(r['seized'] + r['destroyed'] for r in rs):.0f} | "
                         f"{mean(r['inspection_regret'] for r in rs):.0f} | "
                         f"{100 * mean(r['blind_spot_share'] for r in rs):.0f}% |")
    text = '\n'.join(lines)
    print(text)
    with open(os.path.join(a.out, 'exploration_tables.md'), 'w') as fh:
        fh.write(text + '\n')


if __name__ == '__main__':
    main()
