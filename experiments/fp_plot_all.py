"""Fictitious play on the single-A doctrine menu: every A policy's and every B posture's
empirical share (0-1) against the iteration, one column per starting history.
python experiments/fp_plot_all.py _strikecost -> results/fp_convergence_all_strikecost.png"""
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
ca = ['#4f6bff', '#ff3d7f', '#2fe0c2', '#ffb547']
cb = ['#4f6bff', '#ff3d7f', '#2fe0c2', '#ffb547', '#9a6bd1']
fig, axes = plt.subplots(2, 5, figsize=(18.5, 6.4), sharex=True, sharey=True)
for c, (label, ia, ib) in enumerate(starts):
    h = fictitious_play(Q, 20000, ia, ib)
    t = np.array(h['t']); X = np.array(h['x']); Y = np.array(h['y'])
    for i in range(4):
        axes[0, c].plot(t, X[:, i], color=ca[i], lw=1.6, label=A[i])
        axes[0, c].axhline(x[i], color=ca[i], ls=':', lw=1)
    for j in range(5):
        axes[1, c].plot(t, Y[:, j], color=cb[j], lw=1.6, label=B[j])
        axes[1, c].axhline(y[j], color=cb[j], ls=':', lw=1)
    axes[0, c].set_title(label, fontsize=10)
    axes[1, c].set_xlabel('Iteration')
for ax in axes.flat:
    ax.set_xscale('log'); ax.set_ylim(0, 1); ax.grid(alpha=.2)
axes[0, 0].set_ylabel("Country A: share of each policy")
axes[1, 0].set_ylabel("Country B: share of each posture")
axes[0, 4].legend(frameon=False, fontsize=9, loc='center left', bbox_to_anchor=(1.02, 0.5))
axes[1, 4].legend(frameon=False, fontsize=9, loc='center left', bbox_to_anchor=(1.02, 0.5))
fm = lambda z, lab: ', '.join(f'{lab[k].lower()} {100 * z[k]:.0f}%' for k in range(len(z)) if z[k] > 0.005)
fig.suptitle(f'Fictitious play on the doctrine menu: five starting histories, one equilibrium (dotted). A: {fm(x, A)}; B: {fm(y, B)}; value {100 * v:.1f} breakouts per 100', fontsize=11)
fig.tight_layout()
out = os.path.join(R, f'fp_convergence_all{SUF}.png')
fig.savefig(out, dpi=160)
print(out)
