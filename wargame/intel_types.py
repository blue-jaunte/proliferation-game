"""
Country A's private type as intelligence quality (Workshop 2 revision of the report's phi types).

In the report, A's type phi only reweights its scores. Both types target the same facilities,
and knowing the type barely helps B (told vs. learning: Low 293 vs 286, High 243 vs 238
breakouts per 500 games). Here a type is how well A can see B's stock:

    type w in [0, 1]:   A's stock estimate  m^w = w * m (true stock) + (1 - w) * m_hat (heat estimate)

w = 0 is the report's heat-only A; w = 1 sees the true stock (e.g. an insider or audits).
The default grid has five types, w = 0, 0.25, 0.5, 0.75, 1, with a uniform prior.

Every type uses the same decision rule, a nested logit (quantal) response on its own estimate:
  1. pick a mode (inspect, strike, blockade) with probability proportional to exp(U(r) / zeta),
     where U(r) is the mode's best score (as in the report, but with phi = 1);
  2. pick a target within the mode with probability proportional to exp(score / zeta_target).
A logit response is the exact best response to payoffs perturbed by Gumbel noise, and the
maximizer of expected score plus temperature x entropy (Lecture 18): it is a smoothed best
response, not an ad hoc rule. Because every action has positive probability for every type,
one action can never reveal the type outright; the types differ in *where* they look, so B
learns from targets as well as modes.

Country B knows the true stock and the heat, so it can compute every type's action
probabilities exactly. It predicts A with the belief-weighted mix and updates its belief over
all types by Bayes' rule after each action. Treatments, as in the report: 'known', 'prior',
'bayes'.
"""
from __future__ import annotations

import math

from . import engine as E

DEFAULT_TYPES = (0.0, 0.25, 0.5, 0.75, 1.0)


def type_estimate(g: E.Game, m_hat, w: float) -> list:
    return [w * g.m[i] + (1 - w) * m_hat[i] for i in range(E.N)]


def nested_logit(p: dict, est, actions, zeta: float, zeta_target: float) -> list:
    vals = E.action_values(p, est, 1.0, actions)
    modes = [k for k in E.MODES if any(a.kind == k for a in actions)]
    best = [max(v for a, v in zip(actions, vals) if a.kind == k) for k in modes]
    mode_p = E.softmax(best, zeta)
    probs = [0.0] * len(actions)
    for r, k in enumerate(modes):
        idx = [i for i, a in enumerate(actions) if a.kind == k]
        within = E.softmax([vals[i] for i in idx], zeta_target)
        for i, q in zip(idx, within):
            probs[i] = mode_p[r] * q
    return probs


class IntelTypes:
    """A's type and B's belief over the types, for ONE game.

    Use .a_policy and .b_predict as the engine's hooks, then call .observe(record) after each
    round (play() below does this)."""

    def __init__(self, true_w: float, types=DEFAULT_TYPES, prior=None, treatment: str = 'bayes',
                 zeta: float = 10.0, zeta_target: float = 5.0):
        self.types = list(types)
        self.true_w = true_w
        self.k_true = self.types.index(true_w)
        self.prior = list(prior) if prior else [1.0 / len(types)] * len(types)
        self.treatment = treatment
        self.belief = ([1.0 * (k == self.k_true) for k in range(len(types))]
                       if treatment == 'known' else list(self.prior))
        self.zeta, self.zeta_target = zeta, zeta_target
        self._probs = None
        self.beliefs = [list(self.belief)]

    def _all_probs(self, ctx):
        g = ctx.game
        return [nested_logit(g.params, type_estimate(g, ctx.m_hat, w), g.actions, self.zeta, self.zeta_target)
                for w in self.types]

    def b_predict(self, ctx):
        self._probs = self._all_probs(ctx)
        return [sum(b * P[i] for b, P in zip(self.belief, self._probs)) for i in range(len(ctx.game.actions))]

    def a_policy(self, ctx):
        if self._probs is None:
            self._probs = self._all_probs(ctx)
        return self._probs[self.k_true]

    def observe(self, rec):
        if self.treatment == 'bayes':
            idx = rec['action_index']
            post = [b * P[idx] for b, P in zip(self.belief, self._probs)]
            s = sum(post)
            if s > 0:
                self.belief = [x / s for x in post]
        self.beliefs.append(list(self.belief))
        self._probs = None


def play(seed: int, true_w: float, treatment: str = 'bayes', params=None, b_posture=None, **kw):
    """One game with intelligence-quality types. Returns (game, IntelTypes)."""
    g = E.new_game(dict(params or {}, seed=seed, a_type='L', b_belief='prior'))
    it = IntelTypes(true_w, treatment=treatment, **kw)
    while not g.done:
        rec = E.step(g, it.a_policy, b_posture, b_predict=it.b_predict)
        if rec is not None:
            it.observe(rec)
    return g, it


def summarize(g, it) -> dict:
    p = g.params
    kinds = [r['kind'] for r in g.history]
    post_true = [b[it.k_true] for b in it.beliefs[1:]]
    to95 = next((k + 1 for k, x in enumerate(post_true) if x >= 0.95), None)
    # "confidently wrong": some other type gets >= 0.95
    wrong = next((k + 1 for k, b in enumerate(it.beliefs[1:])
                  if max(x for j, x in enumerate(b) if j != it.k_true) >= 0.95), None)
    return dict(seed=p['seed'], w=it.true_w, treatment=it.treatment,
                breakout=int(g.cum_p >= p['breakout_goal']), rounds=len(g.history),
                progress=round(g.cum_p, 3), removed=round(g.cum_s + g.cum_d, 3), blocked=g.cum_b,
                inspect_rounds=kinds.count('inspect'), strike_rounds=kinds.count('facility'),
                blockade_rounds=kinds.count('blockade'),
                belief_true_r1=round(post_true[0], 4) if post_true else '',
                belief_true_final=round(post_true[-1], 4) if post_true else '',
                rounds_to_95=to95 if to95 else 'none', wrong_95_round=wrong if wrong else 'none',
                expected_w=round(sum(w * b for w, b in zip(it.types, it.beliefs[-1])), 4))


def draw_type(seed: int, types=DEFAULT_TYPES) -> float:
    """The site's 'random' intelligence level: uniform over the types, from the seed's type stream."""
    u = E.make_rng(E._js_seed(seed * 104729 + 3))()
    return types[min(len(types) - 1, int(u * len(types)))]
