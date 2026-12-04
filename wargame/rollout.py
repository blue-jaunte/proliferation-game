"""
Rollout for Country A (Lectures 16-17: planning with a model).

Each round A scores a few candidate actions by simulating the rest of the game: take the
candidate now, then follow a base policy (the report's heat rule) to the end, against B's
actual LP (B's planning rule is common knowledge). A plays the candidate with the best average
score over K simulated futures. With exact scores this is one policy-improvement step, so it
can do no worse than the base policy from any state; with sampled scores that is only
approximately true, which the experiments check.

Candidates: the best target of each mode under the heat rule (inspect, strike, blockade), plus
the base policy's own draw is always among them, so rollout can copy the base policy.

What A simulates from:
  * 'full_info': the true state (stocks, heat, progress). A benchmark, not something A sees.
  * 'estimate': A's heat estimate of the stocks, with B's progress assumed known to A
    (A observes M and heat; the report does not give it C, so this is a stated assumption).

Score of a future: 1000 * breakout + final progress (lower is better for A).
"""
from __future__ import annotations

import copy

from . import engine as E


def _clone(g: E.Game, seed: int, m=None) -> E.Game:
    c = copy.copy(g)
    c.params = dict(g.params)
    c.m = list(m if m is not None else g.m)
    c.h = list(g.h)
    c.history = list(g.history[-1:])          # base policy only needs the latest record
    c.rng = E.make_rng(seed & 0xFFFFFFFF)
    return c


def _score(g: E.Game) -> float:
    return 1000.0 * (g.cum_p >= g.params['breakout_goal']) + g.cum_p


def candidates(ctx) -> list:
    """Indices of the best target of each mode under A's own heat-rule scores."""
    g = ctx.game
    _, vals = E.heat_rule_probs(g.params, ctx.m_hat, g.phi(), g.actions)
    out = []
    for kind in E.MODES:
        idx = [i for i, a in enumerate(g.actions) if a.kind == kind]
        if idx:
            out.append(max(idx, key=lambda i: vals[i]))
    return out


def rollout_policy(samples: int = 3, mode: str = 'estimate', b_posture=None, seed: int = 0):
    """Make an A policy that plays the best candidate by rollout. Returns one-hot probs."""
    counter = [0]

    def policy(ctx):
        g = ctx.game
        cands = set(candidates(ctx))
        cands.add(E.sample(ctx.probs_own, E.make_rng((seed * 7 + g.t * 131 + 5) & 0xFFFFFFFF)))
        m0 = g.m if mode == 'full_info' else ctx.m_hat
        scores = {}
        for idx in sorted(cands):
            tot = 0.0
            for k in range(samples):
                counter[0] += 1
                c = _clone(g, seed * 1000003 + g.t * 1009 + k * 17 + idx, m0)
                E.step(c, None, b_posture, a_action=idx)
                while E.step(c, None, b_posture) is not None:
                    pass
                tot += _score(c)
            scores[idx] = tot / samples
        best = min(scores, key=lambda i: scores[i])
        policy.last_scores = scores
        probs = [0.0] * len(g.actions)
        probs[best] = 1.0
        return probs

    policy.__name__ = f'rollout_{mode}_K{samples}'
    policy.simulations = counter
    return policy
