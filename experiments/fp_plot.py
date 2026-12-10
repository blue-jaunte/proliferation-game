"""Plot fictitious play on the doctrine menu from results/fp_matrix.csv: A's and B's empirical
mixes and the duality gap against the iteration (log x), for the same five starting histories
as experiments/fictitious_play_experiments.py. Writes results/fp_convergence.png."""
import csv
import os
import sys

import numpy as np

sys.path.insert(0, os.path.join(os.path.dirname(__file__), '..'))
from wargame.fictitious_play import fictitious_play, minimax      # noqa: E402

R = os.path.join(os.path.dirname(__file__), '..', 'results')
# Optional: python experiments/fp_plot.py <suffix> reads results/fp_doctrine<suffix>.csv (4 x 5,
# the single-A doctrine menu) and writes results/fp_convergence<suffix>.png
SUFFIX = sys.argv[1] if len(sys.argv) > 1 else ''
if SUFFIX:
    rows = list(csv.DictReader(open(os.path.join(R, f'fp_doctrine{SUFFIX}.csv'))))
    Q = np.array([float(r['breakout_rate']) for r in rows]).reshape(4, 5)
else:
    rows = list(csv.DictReader(open(os.path.join(R, 'fp_matrix.csv'))))
    P = np.zeros((9, 5))
    for r in rows:
        P[int(r['i']), int(r['j'])] = float(r['breakout_rate'])
    Q = P[[6, 7, 8, 1]]
v, x, y = minimax(Q)
rng = np.random.default_rng(2026)
for _ in range(2):          # the doctrine menu is first in the experiment, so its starts come first
    pass
starts = [('uniform counts', np.ones(4), np.ones(5))]
for k in range(4):
    starts.append((f'random history {k + 1}', rng.integers(0, 50, 4) + 1e-3, rng.integers(0, 50, 5) + 1e-3))

import matplotlib
matplotlib.use('Agg')
import matplotlib.pyplot as plt
fig, axes = plt.subplots(1, 3, figsize=(12, 3.6))
cols = ['#4f6bff', '#ff3d7f', '#2fe0c2', '#ffb547', '#9aa3c7']
for (label, ia, ib), c in zip(starts, cols):
    h = fictitious_play(Q, 20000, ia, ib)
    t = np.array(h['t'])
    axes[0].plot(t, [xx[1] for xx in h['x']], color=c, label=label)
    axes[1].plot(t, [yy[1] for yy in h['y']], color=c)
    axes[2].plot(t, 100 * np.array(h['gap']), color=c)
axes[0].axhline(x[1], color='k', ls=':', lw=1); axes[1].axhline(y[1], color='k', ls=':', lw=1)
axes[0].set_title(f"A's share of 'always strike' (equilibrium {x[1]:.2f})")
axes[1].set_title(f"B's share of 'rush' (equilibrium {y[1]:.2f})")
axes[2].set_title('Duality gap (breakouts per 100)')
for ax in axes:
    ax.set_xscale('log'); ax.set_xlabel('Iteration')
axes[2].set_yscale('log')
axes[0].legend(frameon=False, fontsize=8)
fig.suptitle(f'Fictitious play on the doctrine menu: five starting histories, one equilibrium (value {100 * v:.1f} breakouts per 100)')
fig.tight_layout()
fig.savefig(os.path.join(R, f'fp_convergence{SUFFIX}.png'), dpi=160)
print('value', v, 'x', x.round(3), 'y', y.round(3))
print('Q', (Q * 100).round(0).tolist())
