"""
The breakout game as a two-player zero-sum Markov game, played by learners
(Lecture 18: learning against other learners).

Coarse game. Each round both players choose at the same time, from small menus:
  * Country A picks an enforcement mode: inspect, strike or blockade. Within the mode it takes
    the best target under its heat estimate (as in the report). A fourth option,
    'inspect_neighbors', inspects the neighbours of the hottest facility instead: B's LP tends
    to ship stock out of a hot facility just before the inspection A's heat rule predicts.
  * Country B picks a posture from wargame/postures.py (baseline, rush, stealth, cautious);
    the posture's LP then sets the allocation.
Both see a coarse shared state x = (stage of the game, B's pace, B's stock):
  * stage: rounds 1-4, 5-8, 9-12, 13-16, 17-20
  * pace: urgency u = remaining need / (rounds left * budget), in 4 bins
  * stock: total stock M, in 3 bins
B's stage payoff is the progress it makes that round, plus a bonus when it breaks out; A's is
the negative (zero-sum). The game is episodic (20 rounds, no discounting): the stage is part
of the state, so the horizon is finite.

The coarse state is a summary, not the full state, so the process is not exactly Markov in x.
The convergence theorems (Watkins-Dayan, Leslie-Collins, Sayin et al.) assume it is; here they
are a guide, and the experiments measure what actually happens.

Learners:
  * naive independent Q-learning: Q(x, own action), epsilon-greedy, constant step. Each player
    treats the other as part of the environment, which keeps changing (no guarantee).
  * decentralized Q-learning (Sayin, Zhang, Leslie, Basar and Ozdaglar 2021): softmax play,
    step alpha / pi(a) for the action played, and a slower value estimate v(x).
"""
from __future__ import annotations

import math
import random
from dataclasses import dataclass, field

from . import engine as E
from .postures import POSTURES

A_MODES = ('inspect', 'facility', 'blockade', 'inspect_neighbors')
B_POSTURES = ('baseline', 'rush', 'stealth', 'cautious')
BREAKOUT_BONUS = 250.0

STAGES = 5
PACE_BINS = (0.6, 0.9, 1.1)          # urgency bin edges
STOCK_BINS = (80.0, 150.0)


def state_of(g: E.Game) -> tuple:
    p = g.params
    stage = min(STAGES - 1, (g.t - 1) * STAGES // p['rounds'])
    need = max(0.0, p['breakout_goal'] - g.cum_p)
    left = max(1, p['rounds'] - g.t + 1)
    u = need / (left * p['alpha_open'] * p['budget'])
    pace = sum(u > e for e in PACE_BINS)
    stock = sum(g.M > e for e in STOCK_BINS)
    return (stage, pace, stock)


def neighbor_set(g: E.Game) -> tuple:
    """The 3 facilities to inspect for 'inspect_neighbors': neighbours of the hottest facility,
    by heat estimate, topped up with the next-hottest other facilities if it has fewer than 3."""
    m_hat = E.heat_estimate(g.M, g.h)
    hot = max(range(E.N), key=lambda i: (g.h[i], -i))
    nbrs = sorted((j - 1 for j in E.NEIGHBORS[hot + 1]), key=lambda i: -m_hat[i])
    rest = sorted((i for i in range(E.N) if i != hot and i not in nbrs), key=lambda i: -m_hat[i])
    return tuple(sorted((nbrs + rest)[:3]))


def a_action_index(g: E.Game, mode: str) -> int:
    """The engine's action index for A's target in the given mode (heat estimate)."""
    if mode == 'inspect_neighbors':
        S = neighbor_set(g)
        return next(i for i, a in enumerate(g.actions) if a.kind == 'inspect' and tuple(a.set) == S)
    m_hat = E.heat_estimate(g.M, g.h)
    vals = E.action_values(g.params, m_hat, g.phi(), g.actions)
    idx = [i for i, a in enumerate(g.actions) if a.kind == mode]
    return max(idx, key=lambda i: vals[i])


def play_round(g: E.Game, a: int, b: int):
    """Play one round with A's mode index a and B's posture index b. Returns (B's payoff, done)."""
    before = g.cum_p
    E.step(g, None, POSTURES[B_POSTURES[b]], a_action=a_action_index(g, A_MODES[a]))
    r = g.cum_p - before
    if g.end_round is not None:
        r += BREAKOUT_BONUS
    return r, g.done


# ------------------------------------------------------------------ learners
def softmax(qs, tau):
    m = max(qs)
    w = [math.exp((q - m) / tau) for q in qs]
    s = sum(w)
    return [x / s for x in w]


def draw(probs, rng):
    r = rng.random()
    for i, p in enumerate(probs):
        r -= p
        if r <= 0:
            return i
    return len(probs) - 1


@dataclass
class NaiveQ:
    """Independent Q-learning on the player's own actions; maximizes its own payoff."""
    n_actions: int
    eps: float = 0.1
    alpha: float = 0.1
    Q: dict = field(default_factory=dict)

    def q(self, x):
        return self.Q.setdefault(x, [0.0] * self.n_actions)

    def policy(self, x, g=None):
        qs = self.q(x)
        best = max(range(self.n_actions), key=lambda a: qs[a])
        return [self.eps / self.n_actions + (1 - self.eps) * (a == best) for a in range(self.n_actions)]

    def greedy(self, x):
        qs = self.q(x)
        best = max(range(self.n_actions), key=lambda a: qs[a])
        return [1.0 * (a == best) for a in range(self.n_actions)]

    def update(self, x, a, r, x2, done, pi_a=None):
        target = r + (0.0 if done else max(self.q(x2)))
        self.q(x)[a] += self.alpha * (target - self.q(x)[a])


@dataclass
class DecentralizedQ:
    """Decentralized Q-learning (Sayin et al. 2021), as in Lecture 18."""
    n_actions: int
    tau: float = 10.0
    Q: dict = field(default_factory=dict)
    V: dict = field(default_factory=dict)
    visits: dict = field(default_factory=dict)
    avg: dict = field(default_factory=dict)       # running average of mixes, per state

    def q(self, x):
        return self.Q.setdefault(x, [0.0] * self.n_actions)

    def policy(self, x, g=None):
        return softmax(self.q(x), self.tau)

    def greedy(self, x):
        return self.average(x)

    def average(self, x):
        a = self.avg.get(x)
        return list(a[1]) if a else [1.0 / self.n_actions] * self.n_actions

    def update(self, x, a, r, x2, done, pi_a):
        n = self.visits[x] = self.visits.get(x, 0) + 1
        alpha = 1.0 / n ** 0.6
        kappa = 1.0 / n ** 0.9
        pi = softmax(self.q(x), self.tau)
        v = self.V.get(x, 0.0)
        self.V[x] = v + kappa * (sum(p * qa for p, qa in zip(pi, self.q(x))) - v)
        target = r + (0.0 if done else self.V.get(x2, 0.0))
        step = min(1.0, alpha / max(pi_a, 1e-12))
        self.q(x)[a] += step * (target - self.q(x)[a])
        k, mean = self.avg.get(x, (0, [0.0] * self.n_actions))
        self.avg[x] = (k + 1, [m + (p - m) / (k + 1) for m, p in zip(mean, pi)])


@dataclass
class Fixed:
    """A frozen policy: a dict state -> mix, with a default for unseen states."""
    table: dict
    default: list

    def policy(self, x, g=None):
        return self.table.get(x, self.default)

    def update(self, *args, **kw):
        pass


def freeze(learner, n_actions) -> Fixed:
    table = {x: learner.greedy(x) for x in learner.Q}
    return Fixed(table, [1.0 / n_actions] * n_actions)


def run_episode(seed, learner_a, learner_b, rng, params=None, learn=True):
    """One game. learner_a maximizes -payoff, learner_b maximizes payoff.
    Returns (B's total payoff, breakout, list of (x, a, b))."""
    g = E.new_game(dict(params or {}, seed=seed, a_type='H'))
    total, trace = 0.0, []
    x = state_of(g)
    while True:
        pa, pb = learner_a.policy(x, g), learner_b.policy(x, g)
        a, b = draw(pa, rng), draw(pb, rng)
        r, done = play_round(g, a, b)
        x2 = state_of(g)
        if learn:
            learner_a.update(x, a, -r, x2, done, pa[a])
            learner_b.update(x, b, r, x2, done, pb[b])
        total += r
        trace.append((x, a, b))
        if done:
            return total, int(g.end_round is not None), trace
        x = x2


def train(learner_a, learner_b, episodes, seed0=0, rng_seed=0, log_every=250, params=None):
    """Train both learners against each other. Returns a learning curve of
    (episodes so far, mean B payoff, breakout rate) over each block of log_every episodes."""
    rng = random.Random(rng_seed)
    curve, block = [], []
    for ep in range(episodes):
        total, brk, _ = run_episode(seed0 + ep, learner_a, learner_b, rng, params)
        block.append((total, brk))
        if len(block) == log_every:
            curve.append((ep + 1, sum(t for t, _ in block) / len(block), sum(b for _, b in block) / len(block)))
            block = []
    return curve


def evaluate(pol_a, pol_b, seeds, rng_seed=12345, params=None):
    """Play without learning. Returns B's mean payoff, the breakout rate, and how often each
    player used each action."""
    rng = random.Random(rng_seed)
    res = [run_episode(s, pol_a, pol_b, rng, params, learn=False) for s in seeds]
    steps = [st for r in res for st in r[2]]
    return dict(payoff=sum(r[0] for r in res) / len(res), breakouts=sum(r[1] for r in res) / len(res),
                a_use={m: sum(a == k for _, a, _ in steps) / len(steps) for k, m in enumerate(A_MODES)},
                b_use={p: sum(b == k for _, _, b in steps) / len(steps) for k, p in enumerate(B_POSTURES)})


class HeatRuleA:
    """The report's A (heat rule, zeta = 10, its own type) as a mix over modes. It reads the
    full game (heat and stock total), not just the coarse state."""
    def policy(self, x, g=None):
        m_hat = E.heat_estimate(g.M, g.h)
        probs, _ = E.heat_rule_probs(g.params, m_hat, g.phi(), g.actions)
        return [sum(p for a, p in zip(g.actions, probs) if a.kind == k) for k in A_MODES]

    def update(self, *args, **kw):
        pass


def fixed_b(posture: str = 'baseline') -> Fixed:
    """B always plays one posture."""
    return Fixed({}, [1.0 * (p == posture) for p in B_POSTURES])
