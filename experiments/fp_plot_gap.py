"""Fictitious play on the single-A doctrine menu: every A policy's and every B posture's
empirical share (0-1) against the iteration, all five starting histories on one graph (colour = option, line style = history).
python experiments/fp_plot_gap.py _single -> results/fp_convergence_gap_single.png (shares plus duality gap)"""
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
fig, axes = plt.subplots(1, 3, figsize=(19, 7.4), gridspec_kw={'width_ratios': [1, 1, 0.8]})
axes[1].sharey(axes[0]); axes[1].tick_params(labelleft=False)
runs = []
for label, ia, ib in starts:
    h = fictitious_play(Q, 20000, ia, ib)
    runs.append((label, np.array(h['t']), np.array(h['x']), np.array(h['y']), np.array(h['gap'])))
for ax, cols, names, eq, key in [(axes[0], ca, A, x, 2), (axes[1], cb, B, y, 3)]:
    for i, name in enumerate(names):
        ax.axhline(eq[i], color=cols[i], lw=7, alpha=.18, zorder=0)
        for (label, t, X, Y, G), ls in zip(runs, styles):
            ax.plot(t, (X if key == 2 else Y)[:, i], color=cols[i], ls=ls, lw=1.4)
    ax.set_xscale('log'); ax.set_ylim(0, 1); ax.grid(alpha=.2); ax.set_xlabel('Iteration')
    leg = ax.legend([Line2D([], [], color=c, lw=2.5) for c in cols[:len(names)]], names,
                    frameon=False, fontsize=9.5, loc='upper center', bbox_to_anchor=(0.5, -0.11), ncol=len(names))
    ax.add_artist(leg)
axes[0].set_title("Country A: share of each policy", fontsize=11)
axes[1].set_title("Country B: share of each posture", fontsize=11)
axes[0].set_ylabel('Share of play')
# Duality gap: how much B could gain against A's empirical mix plus how much A could gain against
# B's, in breakouts per 100. It is 0 exactly at an equilibrium.
for (label, t, X, Y, G), ls in zip(runs, styles):
    axes[2].plot(t[:len(G)], 100 * G, color='0.2', ls=ls, lw=1.4)
axes[2].set_xscale('log'); axes[2].set_yscale('log'); axes[2].grid(alpha=.2, which='both'); axes[2].set_xlabel('Iteration')
axes[2].set_title('Duality gap of the empirical mixes', fontsize=11)
axes[2].set_ylabel('Gap, breakouts per 100 (log scale)')
hl = [Line2D([], [], color='0.25', ls=ls, lw=1.6) for ls in styles] + [Line2D([], [], color='0.5', lw=7, alpha=.25)]
fig.legend(hl, [r[0] for r in runs] + ['Equilibrium share'], frameon=False, fontsize=9.5, ncol=6,
           loc='lower center', bbox_to_anchor=(0.5, 0), handlelength=3.5)
fm = lambda z, lab: ', '.join(f'{lab[k].lower()} {100 * z[k]:.0f}%' for k in range(len(z)) if z[k] > 0.005)
fig.suptitle(f'Fictitious play from five starting histories converges to one equilibrium. A: {fm(x, A)}; B: {fm(y, B)}; value {100 * v:.1f} breakouts per 100', fontsize=11)
fig.tight_layout(rect=(0, 0.12, 1, 1))
fig.text(0.5, 0.058, 'Line style = starting history', ha='center', fontsize=9.5)
out = os.path.join(R, f'fp_convergence_gap{SUF}.png')
fig.savefig(out, dpi=160)
print(out)
