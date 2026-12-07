"""
Breakout game engine: a Python port of js/sim.js (the site's engine).

With the default policies it reproduces the site round by round (see tests/test_engine.py).
On top of the site it has two hooks for Workshop 2 experiments:

* ``a_policy`` decides what Country A actually does. The default is the report's heat rule
  (mode softmax with temperature zeta). Country B always *models* A with the heat rule of
  both types, so an A that deviates from it is something B did not anticipate.
* ``b_posture`` changes how Country B plans each round (see wargame/postures.py). The default
  is the report's LP.

Units, symbols and timing follow the Workshop 1 report, sections 3 and 4.
"""
from __future__ import annotations

import math
import os
import tempfile
from dataclasses import dataclass, field
from typing import Callable, Optional

import highspy

N = 10
EDGES = [(1, 5), (2, 5), (3, 4), (4, 5), (4, 7), (5, 6),
         (7, 8), (7, 9), (8, 9), (8, 10), (9, 10)]
DIRECTED = EDGES + [(v, u) for u, v in EDGES]
NEIGHBORS = {i: [] for i in range(1, N + 1)}
for _u, _v in EDGES:
    NEIGHBORS[_u].append(_v)
    NEIGHBORS[_v].append(_u)
IMPORT_NODES = [1, 2, 3]
REMOTE_NODES = [7, 8, 9, 10]   # behind the mountain: reached from the coast only via 4 -> 7

DEFAULTS = dict(
    rounds=20,
    budget=80,
    import_amount=5,
    c_trans=0.10,
    alpha_open=1.0,
    alpha_covert=0.35,
    penalty_open=0.85,
    penalty_covert=0.10,
    penalty_idle=0.60,
    v_material=2.5,
    heat_aversion=0.05,
    a_type='random',      # 'L', 'H' or 'random' (drawn once per game from the prior)
    phi_low=0.2,
    phi_high=0.7,
    prior_high=0.5,
    b_belief='bayes',     # 'known', 'prior' or 'bayes'
    risk_aversion=1.0,
    comfort=0.5,
    cooling_rate=0.55,
    breakout_goal=1000,
    allow_strikes=1,
    zeta=10,
    seed=42,
    # Spreading B's stock (spread-materiel branch); both off by default, as in the report
    site_cap=0,               # max research (open + covert) per facility per round; 0 = no cap
    inland_hardening=0.0,     # share of losses that inland (non-port) facilities avoid, 0..1
    # Quiet remote sites (quiet-remote-sites branch): facilities 7-10 give off this share of
    # the heat research elsewhere would; 1 = as in the report
    remote_heat=1.0,
    # Hard-to-reach remote sites: an inspection team can cover 3 coastal-side facilities (1-6),
    # or 1 remote facility (7-10) plus 1 coastal-side one; 0 = any 3 facilities, as in the report
    remote_access=0,
    # Three research levels (three-research-levels branch): with deep_covert on, the report's
    # covert research is called discreet, and a third level, covert, makes no heat at all but
    # gives less progress and is seized less when inspected
    deep_covert=0,
    alpha_deep=0.15,
    penalty_deep=0.05,
    # Look-ahead B (lookahead-b branch): B prices the heat it makes by how much it will draw A's
    # inspections and strikes next round, assuming A's attention follows heat shares
    # Inland labs (inland-labs branch): the ports (1-3) are logistics hubs that store and ship
    # but cannot do research, so stock must move inland (4-10) to make progress
    inland_labs=0,
    port_value=0.5,           # with inland labs: B values a unit at a port at this share of a unit
                              # at a lab, since it must still travel inland before it can be used
    lookahead=0,
    lookahead_weight=1.0,     # share of that expected loss B counts (B can still move stock first)
    lookahead_iters=2,
)
HEAT_COVERT = 0.15
NEED_MARGIN = 0.01
_M32 = 0xFFFFFFFF


# ---------------------------------------------------------------- random numbers
def _imul(a: int, b: int) -> int:
    return (a * b) & _M32


def make_rng(seed: int) -> Callable[[], float]:
    """mulberry32, bit-identical to makeRng in js/sim.js."""
    state = [(int(seed) & _M32) or 1]

    def rng() -> float:
        a = (state[0] + 0x6D2B79F5) & _M32
        state[0] = a
        t = _imul(a ^ (a >> 15), 1 | a)
        t = ((t + _imul(t ^ (t >> 7), 61 | t)) & _M32) ^ t
        return ((t ^ (t >> 14)) & _M32) / 4294967296
    return rng


def random_stockpile(seed: int) -> list[float]:
    """20 blocks of 10 units dropped onto random facilities, as on the site."""
    rng = make_rng(seed)
    m = [0.0] * N
    for _ in range(20):
        m[int(math.floor(rng() * N))] += 10
    return m


def _js_seed(x: int) -> int:
    return x & _M32           # JS `>>> 0`


# ---------------------------------------------------------------- Country A's actions
TRIPLES = [(a, b, c) for a in range(N) for b in range(a + 1, N) for c in range(b + 1, N)]


@dataclass(frozen=True)
class Action:
    kind: str                 # 'inspect', 'facility' (strike) or 'blockade'
    set: tuple = ()           # inspected facilities, 0-based
    id: int = 0               # struck facility, 1-based (as on the site)

    def label(self) -> str:
        if self.kind == 'inspect':
            return 'inspect:' + ','.join(str(i + 1) for i in self.set)
        if self.kind == 'facility':
            return f'strike:{self.id}'
        return 'blockade'


def inspection_sets(remote_access: bool = False) -> list[tuple]:
    """The facility sets one inspection round can cover (0-based). With remote_access, a remote
    facility (7-10) takes two of the three slots: 3 near sites, or 1 remote plus 1 near."""
    if not remote_access:
        return list(TRIPLES)
    remote = [i - 1 for i in REMOTE_NODES]
    near = [i for i in range(N) if i not in remote]
    sets = [S for S in TRIPLES if not any(i in remote for i in S)]
    sets += [tuple(sorted((a, b))) for b in remote for a in near]
    return sorted(sets)


def action_list(allow_strikes: bool = True, remote_access: bool = False) -> list[Action]:
    acts = [Action('inspect', set=S) for S in inspection_sets(remote_access)]
    if allow_strikes:
        acts += [Action('facility', id=j + 1) for j in range(N)]
    acts.append(Action('blockade'))
    return acts


def _sum(xs) -> float:
    s = 0.0
    for x in xs:          # left to right, like JS reduce, so floats match the site exactly
        s += x
    return s


def _is_best(v: float, vmax: float) -> bool:
    return v >= vmax - 1e-9 * max(1.0, abs(vmax))


def softmax(values, zeta):
    vmax = max(values)
    if not (zeta > 0):
        best = [1.0 if _is_best(v, vmax) else 0.0 for v in values]
        n = _sum(best)
        return [b / n for b in best]
    w = [math.exp((v - vmax) / zeta) for v in values]
    tot = _sum(w)
    return [x / tot for x in w]


def heat_estimate(M: float, h) -> list[float]:
    """A's stock estimate: total stock M split in proportion to heat (report eq. 1)."""
    H = _sum(h)
    return [(M * x / H if H > 1e-6 else M / N) for x in h]


def exposure(p: dict) -> list:
    """Share of an inspection's or strike's damage each facility takes: 1 at the ports, and
    1 - inland_hardening at the inland facilities (spread-materiel branch)."""
    h = p.get('inland_hardening', 0.0) or 0.0
    return [1.0 if i + 1 in IMPORT_NODES else 1.0 - h for i in range(N)]


def stock_value(p: dict) -> list:
    """Per-facility multiplier on the value of stock kept there: port_value at the ports when
    research happens only inland (inland-labs branch), 1 elsewhere."""
    pv = p.get('port_value', 0.5) if p.get('inland_labs') else 1.0
    return [pv if i + 1 in IMPORT_NODES else 1.0 for i in range(N)]


def heat_scale(p: dict) -> list:
    """Heat each facility gives off per unit of research, relative to the report: remote_heat
    at the remote facilities 7-10 and 1 elsewhere (quiet-remote-sites branch)."""
    r = p.get('remote_heat', 1.0)
    r = 1.0 if r is None else r
    return [r if i + 1 in REMOTE_NODES else 1.0 for i in range(N)]


def action_values(p: dict, m_hat, phi: float, actions) -> list[float]:
    """The heat rule's score of every action (report section 3), scaled by each facility's
    exposure when inland facilities are hardened."""
    e = exposure(p)
    vals = []
    for a in actions:
        if a.kind == 'inspect':
            vals.append(phi * p['penalty_idle'] * _sum(e[i] * m_hat[i] for i in a.set))
        elif a.kind == 'facility':
            vals.append(phi * e[a.id - 1] * m_hat[a.id - 1])
        else:
            vals.append(p['import_amount'] * len(IMPORT_NODES))
    return vals


MODES = ('inspect', 'facility', 'blockade')


def heat_rule_probs(p: dict, m_hat, phi: float, actions, zeta: Optional[float] = None):
    """Mode-first softmax (report eqs. 2-3): pick a mode by softmax of its best score, then a
    best target uniformly. Returns (probabilities, values)."""
    zeta = p['zeta'] if zeta is None else zeta
    vals = action_values(p, m_hat, phi, actions)
    modes = [k for k in MODES if any(a.kind == k for a in actions)]
    best = [max(v for a, v in zip(actions, vals) if a.kind == k) for k in modes]
    mp = softmax(best, zeta)
    probs = [0.0] * len(actions)
    for r, k in enumerate(modes):
        targets = [i for i, a in enumerate(actions) if a.kind == k and _is_best(vals[i], best[r])]
        for i in targets:
            probs[i] = mp[r] / len(targets)
    return probs, vals


def marginals(actions, probs):
    """Each facility's probability of being inspected (pi) or struck (atk)."""
    pi, atk = [0.0] * N, [0.0] * N
    for a, pr in zip(actions, probs):
        if a.kind == 'inspect':
            for i in a.set:
                pi[i] += pr
        elif a.kind == 'facility':
            atk[a.id - 1] += pr
    return pi, atk


def sample(probs, rng) -> int:
    r = rng()
    for i, pr in enumerate(probs):
        r -= pr
        if r <= 0:
            return i
    return len(probs) - 1


# ---------------------------------------------------------------- Country B's LP
# B's LP is solved by HiGHS from the same CPLEX-format text that js/sim.js builds. Round 1 (and
# other symmetric rounds) have many equally good allocations; passing HiGHS the identical model,
# with variables in the identical order, makes it pick the same one as the site, so the Python
# and browser runs follow the same trajectory. highspy is pinned to 1.8.1 to match highs-js 1.8.0.


@dataclass
class RoundPlan:
    """Everything B's LP needs for one round. Postures edit this before it is solved."""
    m: list
    pi: list
    atk: list
    v: float
    heat_cost: float
    need: float
    budget: float
    alpha_open: float
    alpha_covert: float
    penalty_open: float
    penalty_covert: float
    penalty_idle: float
    c_trans: float
    open_cap: Optional[float] = None      # optional cap on total open research (postures)
    exposure: Optional[list] = None       # per-facility damage share (None = all 1)
    site_cap: float = 0.0                 # per-facility research cap (0 = none)
    heat_scale: Optional[list] = None     # per-facility heat per unit of research (None = all 1)
    deep: Optional[tuple] = None          # (alpha_deep, penalty_deep) when the third level is on
    heat_extra: Optional[list] = None     # look-ahead B: extra price per unit of heat at each facility
    no_lab: Optional[list] = None         # facilities (1-based) where research is not allowed
    value: Optional[list] = None          # per-facility multiplier on the value of stock kept there


def _num(x: float) -> str:
    s = f'{abs(x):.10f}'.rstrip('0').rstrip('.')
    return s or '0'


def _terms(lst) -> str:
    out = [f"{'-' if c < 0 else '+'} {_num(c)} {v}" for c, v in lst if abs(c) >= 1e-12]
    if not out:
        return '0 ' + lst[0][1]
    return '\n   '.join(' '.join(out[i:i + 6]) for i in range(0, len(out), 6))


def build_lp(plan: RoundPlan) -> str:
    """B's round LP (report eqs. 7-11) as CPLEX LP text, term for term as buildLP in js/sim.js."""
    obj, prog, bud, cons = [(1, 'Q')], [(1, 'Q')], [], []
    e = plan.exposure or [1.0] * N
    hs = plan.heat_scale or [1.0] * N
    # price per unit of heat at each facility (look-ahead B adds its extra price)
    val = plan.value or [1.0] * N
    hp = [plan.heat_cost * hs[i] + (plan.heat_extra[i] * hs[i] if plan.heat_extra else 0.0) for i in range(N)]
    for i in range(1, N + 1):
        r, a = plan.pi[i - 1], plan.atk[i - 1]
        if plan.value:
            keep = lambda d: val[i - 1] * max(0, 1 - e[i - 1] * (a + r * d))   # noqa: E731
        else:
            keep = lambda d: max(0, 1 - e[i - 1] * (a + r * d))   # noqa: E731
        obj += [(plan.v * keep(plan.penalty_open) - hp[i - 1], f'o_{i}'),
                (plan.v * keep(plan.penalty_covert) - hp[i - 1] * HEAT_COVERT, f'k_{i}'),
                (plan.v * keep(plan.penalty_idle), f's_{i}')]
        for j in NEIGHBORS[i]:
            ship = max(0, 1 - e[j - 1] * plan.atk[j - 1] - e[i - 1] * r * plan.penalty_idle)
            obj.append(((plan.v * val[i - 1] * ship if plan.value else plan.v * ship) - plan.c_trans, f'f_{j}_{i}'))
        prog += [(-max(0, 1 - r - a) * plan.alpha_open, f'o_{i}'), (-(1 - a) * plan.alpha_covert, f'k_{i}')]
        bud += [(1, f'o_{i}'), (1, f'k_{i}')]
        use = [(1, f'o_{i}'), (1, f'k_{i}'), (1, f's_{i}')] + [(1, f'f_{i}_{j}') for j in NEIGHBORS[i]]
        if plan.deep:
            # covert (level 3): no heat, survives inspection, seized at rate penalty_deep
            ad, dd = plan.deep
            obj.append((plan.v * keep(dd), f'z_{i}'))
            prog.append((-(1 - a) * ad, f'z_{i}'))
            bud.append((1, f'z_{i}'))
            use.insert(2, (1, f'z_{i}'))
        cons.append(f'stock_{i}: {_terms(use)} = {_num(plan.m[i - 1])}')
    cons.append(f'budget: {_terms(bud)} <= {_num(plan.budget)}')
    cons.append(f'progress: {_terms(prog)} <= 0')
    if plan.site_cap and plan.site_cap > 0:
        for i in range(1, N + 1):
            zt = f' + 1 z_{i}' if plan.deep else ''
            cons.append(f'scap_{i}: + 1 o_{i} + 1 k_{i}{zt} <= {_num(plan.site_cap)}')
    if plan.no_lab:
        for i in plan.no_lab:
            zt = f' + 1 z_{i}' if plan.deep else ''
            cons.append(f'nolab_{i}: + 1 o_{i} + 1 k_{i}{zt} = 0')
    if plan.open_cap is not None:
        cons.append(f'opencap: {_terms([(1, f"o_{i}") for i in range(1, N + 1)])} <= {_num(max(0, plan.open_cap))}')
    return ('Maximize\n obj: ' + _terms(obj) + '\nSubject To\n ' + '\n '.join(cons)
            + f'\nBounds\n Q <= {_num(max(0, plan.need))}\nEnd\n')


_LP_DIR = tempfile.mkdtemp(prefix='wargame_lp_')


def lookahead_prices(p: dict, plan: RoundPlan, h, o, k, z, flows, pi, atk, t: int) -> list:
    """Look-ahead B's extra price per unit of heat at each facility.

    B assumes that next round A spreads its attention over facilities in proportion to their heat
    shares: facility i is inspected with probability 3 P_I h'_i / H' and struck with probability
    P_S h'_i / H'. Then the stock B expects to lose next round is
        Theta * sum_i e_i m'_i h'_i / H',   Theta = d_idle * sum_i pi_i + sum_i a_i,
    and one more unit of heat at i costs about v_(t+1) * Theta * e_i * m'_i / H', holding H' and
    the stock m'_i that B plans to have at i next round at their values in B's current plan."""
    hs = heat_scale(p)
    e = exposure(p)
    h_next = [p['cooling_rate'] * h[i] + hs[i] * (o[i] + HEAT_COVERT * k[i]) for i in range(N)]
    H = max(1.0, _sum(h_next))
    m_next = list(plan.m)
    for (u, w), x in flows.items():
        m_next[u - 1] -= x
        m_next[w - 1] += x
    # B can ship stock out before an inspection it sees coming, but a strike lands before any
    # convoy leaves; lookahead_dodge = 1 counts only strikes, 0 counts inspections too
    dodge = p.get('lookahead_dodge', 0)
    theta = (1 - dodge) * p['penalty_idle'] * _sum(pi) + _sum(atk)
    v_next = worth(p, t + 1)
    w = p.get('lookahead_weight', 1.0)
    return [w * v_next * theta * e[i] * max(0.0, m_next[i]) / H for i in range(N)]


def solve_b(plan: RoundPlan):
    """Solve B's round LP. Returns (o, k, s, flows) with flows keyed by directed arc (u, v)."""
    o, k, s, _z, flows = solve_b_levels(plan)
    return o, k, s, flows


def solve_b_levels(plan: RoundPlan):
    """Like solve_b, but also returns the third research level: (o, k, s, z, flows)."""
    path = os.path.join(_LP_DIR, f'b_{os.getpid()}.lp')
    with open(path, 'w') as fh:
        fh.write(build_lp(plan))
    h = highspy.Highs()
    h.setOptionValue('output_flag', False)
    h.readModel(path)
    h.run()
    status = h.modelStatusToString(h.getModelStatus())
    if status != 'Optimal':
        raise RuntimeError(f'B LP: solver returned {status}')
    values = h.getSolution().col_value
    col = {h.getColName(i)[1]: values[i] for i in range(h.getNumCol())}
    clean = lambda name: (lambda v: 0.0 if abs(v) < 1e-9 else float(v))(col.get(name, 0.0))  # noqa: E731
    o = [clean(f'o_{i}') for i in range(1, N + 1)]
    k = [clean(f'k_{i}') for i in range(1, N + 1)]
    s = [clean(f's_{i}') for i in range(1, N + 1)]
    z = [clean(f'z_{i}') for i in range(1, N + 1)]
    flows = {(u, w): clean(f'f_{u}_{w}') for (u, w) in DIRECTED}
    return o, k, s, z, flows


# ---------------------------------------------------------------- the game
@dataclass
class Game:
    params: dict
    type: str
    q: float
    rng: Callable[[], float]
    m: list
    h: list
    t: int = 1                      # next round to play
    cum_p: float = 0.0
    cum_s: float = 0.0
    cum_d: float = 0.0
    cum_b: float = 0.0
    end_round: Optional[int] = None
    actions: list = field(default_factory=list)
    history: list = field(default_factory=list)

    @property
    def done(self) -> bool:
        return self.end_round is not None or self.t > self.params['rounds']

    @property
    def M(self) -> float:
        """Total stock, which A knows by bookkeeping."""
        return _sum(self.m)

    def phi(self, typ: Optional[str] = None) -> float:
        typ = typ or self.type
        return self.params['phi_high'] if typ == 'H' else self.params['phi_low']


def new_game(params: Optional[dict] = None, stock: Optional[list] = None) -> Game:
    p = dict(DEFAULTS)
    p.update(params or {})
    stock = random_stockpile(p['seed']) if stock is None else stock
    m0 = [max(0.0, float(x)) for x in stock]
    if p['a_type'] in ('L', 'H'):
        typ = p['a_type']
    else:
        typ = 'H' if make_rng(_js_seed(p['seed'] * 104729 + 3))() < p['prior_high'] else 'L'
    q = (1.0 if typ == 'H' else 0.0) if p['b_belief'] == 'known' else p['prior_high']
    return Game(params=p, type=typ, q=q, rng=make_rng(_js_seed(p['seed'] * 7919 + 17)),
                m=m0, h=[0.0] * N, actions=action_list(bool(p['allow_strikes']), bool(p.get('remote_access'))))


def worth(p: dict, rnd: int) -> float:
    T = p['rounds']
    return p['v_material'] * max(0, T - rnd) / max(1, T - 1)


def round_plan(g: Game, pi, atk) -> tuple[RoundPlan, dict]:
    """B's planning inputs for this round, before any posture edits them (report section 4)."""
    p, t = g.params, g.t
    need = max(0.0, p['breakout_goal'] - g.cum_p)
    rounds_left = p['rounds'] - t + 1
    v = worth(p, t)
    heat_cost = p['heat_aversion'] * worth(p, t + 1)
    urgency = need / (rounds_left * p['alpha_open'] * p['budget'])
    comfort = min(0.99, max(0.0, p['comfort']))
    gamma = 1 + (p['risk_aversion'] - 1) * min(1.0, max(0.0, (1 - urgency) / (1 - comfort)))
    inflate = lambda x: min(1.0, gamma * x)   # noqa: E731
    target = need + NEED_MARGIN if need > 0 else 0.0
    plan = RoundPlan(m=list(g.m), pi=[inflate(x) for x in pi], atk=[inflate(x) for x in atk],
                     v=v, heat_cost=heat_cost, need=target, budget=p['budget'],
                     alpha_open=p['alpha_open'], alpha_covert=p['alpha_covert'],
                     penalty_open=p['penalty_open'], penalty_covert=p['penalty_covert'],
                     penalty_idle=p['penalty_idle'], c_trans=p['c_trans'],
                     exposure=exposure(p) if p.get('inland_hardening') else None,
                     site_cap=p.get('site_cap', 0) or 0,
                     heat_scale=heat_scale(p) if p.get('remote_heat', 1.0) != 1.0 else None,
                     deep=(p['alpha_deep'], p['penalty_deep']) if p.get('deep_covert') else None,
                     no_lab=list(IMPORT_NODES) if p.get('inland_labs') else None,
                     value=stock_value(p) if p.get('inland_labs') else None)
    return plan, dict(gamma=gamma, urgency=urgency, need=need, rounds_left=rounds_left)


@dataclass
class AContext:
    """What Country A sees when it moves: total stock, heat, the round, B's (public) belief,
    and its own past actions and what they found. Policies must not read Game.m."""
    game: Game
    m_hat: list
    probs_low: list
    probs_high: list
    probs_own: list


APolicy = Callable[[AContext], list]


def heat_rule(ctx: AContext) -> list:
    """The report's policy: the true type's mode softmax."""
    return ctx.probs_own


def step(g: Game, a_policy: Optional[APolicy] = None, b_posture=None, a_action: Optional[int] = None,
         b_predict: Optional[APolicy] = None):
    """Play one round. ``a_action`` forces A's action index (used by rollout and tests).
    ``b_predict(ctx)``, if given, replaces B's prediction of A's action probabilities (by default
    the belief-weighted mix of both types' heat rules), for example when B knows A's policy.
    Returns the round record, or None if the game is over."""
    if g.done:
        return None
    p, actions = g.params, g.actions
    m_hat = heat_estimate(g.M, g.h)
    pL, _ = heat_rule_probs(p, m_hat, p['phi_low'], actions)
    pH, _ = heat_rule_probs(p, m_hat, p['phi_high'], actions)
    q = g.q
    own = pH if g.type == 'H' else pL
    if b_predict is None:
        predicted = [(1 - q) * x + q * y for x, y in zip(pL, pH)]
    else:
        predicted = b_predict(AContext(g, m_hat, pL, pH, own))
    pi, atk = marginals(actions, predicted)

    if a_action is None:
        probs = (a_policy or heat_rule)(AContext(g, m_hat, pL, pH, own))
        idx = sample(probs, g.rng)
    else:
        idx, probs = a_action, None
    choice = actions[idx]

    q_next = q
    if p['b_belief'] == 'bayes':
        denom = (1 - q) * pL[idx] + q * pH[idx]
        if denom > 1e-300:
            q_next = q * pH[idx] / denom
    g.q = q_next

    plan, posture = round_plan(g, pi, atk)
    if b_posture is not None:
        b_posture(g, plan)
    o, k, s, z, flows = solve_b_levels(plan)
    if p.get('lookahead'):
        for _ in range(int(p.get('lookahead_iters', 2))):
            plan.heat_extra = lookahead_prices(p, plan, g.h, o, k, z, flows, pi, atk, g.t)
            o, k, s, z, flows = solve_b_levels(plan)

    insp = [0] * N
    if choice.kind == 'inspect':
        for i in choice.set:
            insp[i] = 1
    struck = choice.id - 1 if choice.kind == 'facility' else -1
    blockade = choice.kind == 'blockade'
    imports = [0.0] * N
    if not blockade:
        for i in IMPORT_NODES:
            imports[i - 1] = p['import_amount']
    blocked = p['import_amount'] * len(IMPORT_NODES) if blockade else 0

    inflows, outflows = [0.0] * N, [0.0] * N
    for (u, w) in DIRECTED:
        x = flows[(u, w)]
        if x <= 0 or u - 1 == struck:
            continue
        outflows[u - 1] += x
        inflows[w - 1] += x
    if struck >= 0:
        o[struck] = k[struck] = s[struck] = z[struck] = 0.0

    prog_open = [(1 - insp[i]) * p['alpha_open'] * o[i] for i in range(N)]
    prog_cov = [p['alpha_covert'] * k[i] + p['alpha_deep'] * z[i] for i in range(N)]
    e = exposure(p)
    losses = [insp[i] * e[i] * (p['penalty_open'] * o[i] + p['penalty_covert'] * k[i]
                                + p['penalty_idle'] * (s[i] + inflows[i])
                                + p['penalty_deep'] * z[i]) for i in range(N)]
    seized = _sum(losses)
    destroyed = 0.0
    if struck >= 0:
        # A hardened facility keeps 1 - exposure of its stock (it stays put this round)
        losses[struck] = e[struck] * g.m[struck]
        destroyed = losses[struck]
    progress = _sum(prog_open[i] + prog_cov[i] for i in range(N))
    g.cum_p += progress
    g.cum_s += seized
    g.cum_d += destroyed
    g.cum_b += blocked
    if g.cum_p >= p['breakout_goal']:
        g.end_round = g.t

    rec = dict(round=g.t, action=choice.label(), kind=choice.kind, action_index=idx,
               m=list(g.m), h=list(g.h), m_hat=m_hat, pi=pi, atk=atk,
               q=q, q_next=q_next, like_low=pL[idx], like_high=pH[idx],
               mode_probs_own={k: _sum(pr for a, pr in zip(actions, own) if a.kind == k) for k in MODES},
               n_open=o, n_covert=k, n_deep=z, s_idle=s, losses=losses, inflows=inflows,
               progress=progress, seized=seized, destroyed=destroyed, blocked=blocked,
               cum_progress=g.cum_p, **posture)
    g.history.append(rec)

    g.m = [max(0.0, g.m[i] - outflows[i] + inflows[i] - losses[i]) + imports[i] for i in range(N)]
    hs = heat_scale(p)
    g.h = [p['cooling_rate'] * g.h[i] + hs[i] * (o[i] + HEAT_COVERT * k[i]) for i in range(N)]
    if struck >= 0:
        g.h[struck] = 0.0
    g.t += 1
    return rec


def play(params: Optional[dict] = None, stock=None, a_policy=None, b_posture=None, b_predict=None) -> Game:
    g = new_game(params, stock)
    while step(g, a_policy, b_posture, b_predict=b_predict) is not None:
        pass
    return g
