"""Fictitious play on the single-A doctrine menu: every A policy's and every B posture's
empirical share (0-1) against the iteration, all five starting histories on one graph (colour = option, line style = history).
python experiments/fp_plot_one.py _strikecost -> results/fp_convergence_one_strikecost.png"""
import csv, os, sys
import numpy as np
sys.path.insert(0, os.path.join(os.path.dirname(__file__), '..'))
from wargame.fictitious_play import fictitious_play, minimax  # noqa: E402
import matplotlib
matplotlib.use('Agg')
import matplotlib.pyplot as plt

R = os.path.join(os.path.dirname(__file__), '..', 'results')
SUF = sys.argv[1] if len(sys.argv) > 1 else '_strikecost'
rows = list(csv.DictReader(open(os.path.join(R, f'fp_doctrine{SUF}.csv'))))
Q = np.array([float(r['breakout_rate']) for r in rows]).reshape(4, 5)
v, x, y = minimax(Q)
A = ['Always inspect', 'Always strike', 'Always blockade', 'Heat rule']
B = ['Baseline', 'Rush', 'Stealth', 'Cautious', 'Stash, then surge']
rng = np.random.default_rng(2026)
starts = [('Uniform counts', np.ones(4), np.ones(5))]
for k in range(4):
    starts.append((f'Random history {k + 1}', rng.integers(0, 50, 4) + 1e-3, rng.integers(0, 50, 5) + 1e-3))
from matplotlib.lines import Line2D
ca = ['#4f6bff', '#ff3d7f', '#2fe0c2', '#ffb547']
cb = ['#4f6bff', '#ff3d7f', '#2fe0c2', '#ffb547', '#9a6bd1']
styles = ['-', '--', '-.', ':', (0, (6, 2, 1, 2, 1, 2))]
fig, axes = plt.subplots(1, 2, figsize=(15, 7.2), sharey=True)
runs = []
for label, ia, ib in starts:
    h = fictitious_play(Q, 20000, ia, ib)
    runs.append((label, np.array(h['t']), np.array(h['x']), np.array(h['y'])))
for ax, cols, names, eq, key in [(axes[0], ca, A, x, 2), (axes[1], cb, B, y, 3)]:
    for i, name in enumerate(names):
        ax.axhline(eq[i], color=cols[i], lw=7, alpha=.18, zorder=0)
        for (label, t, X, Y), ls in zip(runs, styles):
            ax.plot(t, (X if key == 2 else Y)[:, i], color=cols[i], ls=ls, lw=1.4)
    ax.set_xscale('log'); ax.set_ylim(0, 1); ax.grid(alpha=.2); ax.set_xlabel('Iteration')
    leg = ax.legend([Line2D([], [], color=c, lw=2.5) for c in cols[:len(names)]], names,
                    frameon=False, fontsize=9.5, loc='upper center', bbox_to_anchor=(0.5, -0.11), ncol=len(names))
    ax.add_artist(leg)
axes[0].set_title("Country A: share of each policy", fontsize=11)
axes[1].set_title("Country B: share of each posture", fontsize=11)
axes[0].set_ylabel('Share of play')
hl = [Line2D([], [], color='0.25', ls=ls, lw=1.6) for ls in styles] + [Line2D([], [], color='0.5', lw=7, alpha=.25)]
fig.legend(hl, [r[0] for r in runs] + ['Equilibrium share'], frameon=False, fontsize=9.5, ncol=6,
           loc='lower center', bbox_to_anchor=(0.5, 0), handlelength=3.5)
fm = lambda z, lab: ', '.join(f'{lab[k].lower()} {100 * z[k]:.0f}%' for k in range(len(z)) if z[k] > 0.005)
fig.suptitle(f'Fictitious play from five starting histories converges to one equilibrium. A: {fm(x, A)}; B: {fm(y, B)}; value {100 * v:.1f} breakouts per 100', fontsize=11)
fig.tight_layout(rect=(0, 0.1, 1, 1))
fig.text(0.5, 0.052, 'Line style = starting history', ha='center', fontsize=9.5)
out = os.path.join(R, f'fp_convergence_one{SUF}.png')
fig.savefig(out, dpi=160)
print(out)
