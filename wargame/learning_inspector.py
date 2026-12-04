"""
Country A as a learner (Lectures 13-15: learning from actions, traps and exploration).

The report's A splits B's total stock M across facilities in proportion to heat. But idle
stock makes no heat, so a reserve stored at a cold facility looks empty, the heat rule never
inspects it, and nothing A observes contradicts that belief: a self-confirming trap.

The learning A here separates what heat shows from what it cannot:

  * Visible stock. Heat follows h' = lambda h + o + eta k, so A recovers last round's research
    at each facility as r_i = h_i(now) - lambda h_i(before).
  * Hidden stock. A knows M by bookkeeping, so the stock heat does not explain is
    U = max(0, M - sum_i r_i). A does not know where it is.
  * Where the hidden stock is: one Beta(a_i, b_i) belief per facility about "a stash is here"
    (the Bernoulli-bandit model of the lectures). An inspection or strike at i reveals the
    stock there; finding at least `stash_min` units more than r_i counts as a hit. Counts decay
    by `forget` each round because B can move its stash.

A's estimate is m_i = r_i + U * w_i / sum_j w_j, where w_i comes from the exploration rule:

  * 'heat'      the report's A (heat shares only; no learning)
  * 'uniform'   w_i = 1: splits the hidden stock evenly, no learning (isolates the value of
                reading research from heat; the other rules add learning on top of it)
  * 'greedy'    w_i = posterior mean (myopic: learns only where it already looks)
  * 'thompson'  w_i = one draw from Beta(a_i, b_i) per round (probability matching)
  * 'ucb'       w_i = posterior mean + c * sqrt(ln t / n_i) (optimism)

The estimate then feeds the report's mode-first rule with A's own phi. B still predicts A with
the heat rule: it does not know A has changed.
"""
from __future__ import annotations

import math

from . import engine as E

RULES = ('heat', 'uniform', 'greedy', 'thompson', 'ucb')


def _touched(rec) -> list:
    if rec['kind'] == 'inspect':
        return [int(x) - 1 for x in rec['action'].split(':')[1].split(',')]
    if rec['kind'] == 'facility':
        return [int(rec['action'].split(':')[1]) - 1]
    return []


def _beta_draw(rng, a, b):
    """Beta(a, b) draw from two Gamma draws (Marsaglia-Tsang), using the engine's RNG."""
    def gamma(k):
        if k < 1:
            return gamma(k + 1) * max(rng(), 1e-12) ** (1 / k)
        d = k - 1 / 3
        c = 1 / math.sqrt(9 * d)
        while True:
            u1, u2 = max(rng(), 1e-12), rng()
            x = math.sqrt(-2 * math.log(u1)) * math.cos(2 * math.pi * u2)
            v = (1 + c * x) ** 3
            if v > 0 and math.log(max(rng(), 1e-12)) < 0.5 * x * x + d - d * v + d * math.log(v):
                return d * v
    x, y = gamma(a), gamma(b)
    return x / (x + y)


def learning_policy(rule: str = 'thompson', prior=(1.0, 1.0), stash_min: float = 5.0,
                    forget: float = 0.9, ucb_c: float = 1.0, seed: int = 0):
    """Make an A policy for ONE game (it keeps its beliefs across rounds)."""
    if rule not in RULES:
        raise ValueError(rule)
    rng = E.make_rng((seed * 2654435761 + 11) & 0xFFFFFFFF)
    a = [prior[0]] * E.N
    b = [prior[1]] * E.N
    seen = [0]

    def policy(ctx):
        g = ctx.game
        p = g.params
        if rule == 'heat':
            return ctx.probs_own
        lam = p['cooling_rate']
        prev_h = g.history[-1]['h'] if g.history else [0.0] * E.N
        r = [max(0.0, g.h[i] - lam * prev_h[i]) for i in range(E.N)]
        # Learn from what A's own inspections and strikes found
        for i in range(E.N):
            a[i] *= forget
            b[i] *= forget
        for rec in g.history[seen[0]:]:
            r_then = rec.get('_r_est', [0.0] * E.N)
            for i in _touched(rec):
                if rec['m'][i] - r_then[i] >= stash_min:
                    a[i] += 1
                else:
                    b[i] += 1
        seen[0] = len(g.history)
        U = max(0.0, g.M - sum(r))
        n = [a[i] + b[i] for i in range(E.N)]
        mean = [a[i] / (a[i] + b[i]) for i in range(E.N)]
        if rule == 'uniform':
            w = [1.0] * E.N
        elif rule == 'greedy':
            w = mean
        elif rule == 'thompson':
            w = [_beta_draw(rng, a[i], b[i]) for i in range(E.N)]
        else:
            t = g.t
            w = [mean[i] + ucb_c * math.sqrt(math.log(t + 1) / max(n[i], 1e-9)) for i in range(E.N)]
        W = sum(w)
        est = [r[i] + (U * w[i] / W if W > 0 else U / E.N) for i in range(E.N)]
        policy.last_estimate = est
        policy.last_r = r
        probs, _ = E.heat_rule_probs(p, est, g.phi(), g.actions)
        return probs

    policy.__name__ = f'learn_{rule}'
    return policy


def play_learning(params, rule='thompson', b_posture=None, **kw):
    """Play one game with a learning A, recording A's visible-research estimate each round so
    later rounds can tell a stash from research."""
    g = E.new_game(params)
    pol = learning_policy(rule, seed=g.params['seed'], **kw)
    while not g.done:
        rec = E.step(g, pol, b_posture)
        if rec is not None:
            rec['_r_est'] = list(getattr(pol, 'last_r', [0.0] * E.N))
    return g


def inspection_regret(g) -> list:
    """Per round: stock in the best 3 facilities minus stock in the 3 A inspected (0 in rounds
    A did not inspect). How far A's inspections were from the best possible ones."""
    out = []
    for rec in g.history:
        if rec['kind'] != 'inspect':
            out.append(0.0)
            continue
        best = sum(sorted(rec['m'], reverse=True)[:3])
        out.append(best - sum(rec['m'][i] for i in _touched(rec)))
    return out


def blind_spot_share(g, rounds=None) -> float:
    """Average share of B's stock at facilities with no heat (invisible to the heat estimate)."""
    xs = []
    for rec in g.history[1:]:
        if rounds and rec['round'] not in rounds:
            continue
        M = sum(rec['m'])
        if M > 0:
            xs.append(sum(rec['m'][i] for i in range(E.N) if rec['h'][i] < 1e-6) / M)
    return sum(xs) / len(xs) if xs else 0.0
