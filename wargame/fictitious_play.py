"""
Fictitious play and the minimax LP for a finite two-player zero-sum matrix game
(Lectures 3-4 and 12).

Convention: payoff[i][j] is what the column player (B) gets and the row player (A) pays when
A plays row i and B plays column j. A minimizes, B maximizes. A constant-sum game (here,
breakout probability) works the same way.

Fictitious play (Brown 1951): each round, each player best-responds to the empirical frequency
of the other's past play, starting from fictitious initial counts. Robinson (1951): in a finite
two-player zero-sum game the empirical frequencies converge to the set of Nash equilibria, from
any initial counts, even when the actual play keeps cycling. Progress is measured by the gap
    V(x, y) = max_j (x^T P)_j - min_i (P y)_i  >= 0,
which is 0 exactly at an equilibrium (the Lyapunov function of Lecture 12).
"""
from __future__ import annotations

import numpy as np
from scipy.optimize import linprog


def minimax(payoff):
    """Exact equilibrium by LP. Returns (value, A's mix x, B's mix y)."""
    P = np.asarray(payoff, float)
    m, n = P.shape
    # A: min v s.t. (x^T P)_j <= v for all j, sum x = 1, x >= 0
    c = np.r_[np.zeros(m), 1.0]
    res = linprog(c, A_ub=np.c_[P.T, -np.ones(n)], b_ub=np.zeros(n),
                  A_eq=np.r_[np.ones(m), 0.0][None], b_eq=[1.0],
                  bounds=[(0, None)] * m + [(None, None)], method='highs')
    x, v = res.x[:m], res.x[m]
    # B: max w s.t. (P y)_i >= w for all i
    c = np.r_[np.zeros(n), -1.0]
    res = linprog(c, A_ub=np.c_[-P, np.ones(m)], b_ub=np.zeros(m),
                  A_eq=np.r_[np.ones(n), 0.0][None], b_eq=[1.0],
                  bounds=[(0, None)] * n + [(None, None)], method='highs')
    y = res.x[:n]
    return float(v), x, y


def fictitious_play(payoff, iters=5000, init_a=None, init_b=None, record_every=1):
    """Discrete-time simultaneous fictitious play. init_a / init_b are the fictitious initial
    counts (any nonnegative, nonzero vectors). Returns a dict with the trajectory of empirical
    mixes, the gap, and the sequence of actual plays."""
    P = np.asarray(payoff, float)
    m, n = P.shape
    ca = np.array(init_a if init_a is not None else np.ones(m), float)
    cb = np.array(init_b if init_b is not None else np.ones(n), float)
    hist = dict(t=[], x=[], y=[], gap=[], upper=[], lower=[], plays=[])
    for t in range(1, iters + 1):
        x, y = ca / ca.sum(), cb / cb.sum()
        i = int(np.argmin(P @ y))        # A's best response to B's empirical mix
        j = int(np.argmax(x @ P))        # B's best response to A's empirical mix
        ca[i] += 1
        cb[j] += 1
        hist['plays'].append((i, j))
        if t % record_every == 0 or t == iters:
            x, y = ca / ca.sum(), cb / cb.sum()
            up, lo = float(np.max(x @ P)), float(np.min(P @ y))
            hist['t'].append(t)
            hist['x'].append(x.copy())
            hist['y'].append(y.copy())
            hist['upper'].append(up)
            hist['lower'].append(lo)
            hist['gap'].append(up - lo)
    return hist
