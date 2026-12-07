"""
One round of the breakout game as a zero-sum game, solved exactly by one LP.

Within a round, B commits its allocation y = (o, k, s, f) before it sees A's action, and A's
action matters to B only through its marginals x = (pi, a, beta): each facility's probability
of being inspected (pi_i) or struck (a_i), and the probability of a blockade (beta). B's round
payoff is its own LP objective (report eq. 7) plus the value of the imports it receives:

    U(x, y) = sum_i [ alpha_o (1 - pi_i - a_i) o_i + alpha_k (1 - a_i) k_i ]          progress
            + v sum_i [ (1 - a_i - pi_i d_o) o_i + (1 - a_i - pi_i d_k) k_i
                        + (1 - a_i - pi_i d_s) s_i ]                                  stock kept
            + sum_(u,w) [ v (1 - a_u - pi_w d_s) - c ] f_uw                            shipments
            - kappa sum_i (o_i + eta k_i)                                             heat
            + v |P| I_p (1 - beta)                                                    imports

A minimizes it and B maximizes it. U is linear in x for fixed y and linear in y for fixed x, and
B's constraints (stock, budget) do not involve x. Every x with
    P_I + P_S + beta = 1,  sum_i pi_i = 3 P_I,  0 <= pi_i <= P_I,  sum_i a_i = P_S
comes from some mix of A's 131 actions (marginals_to_actions builds one). So A's minimax
problem min_x max_y U(x, y) becomes one LP by replacing B's inner LP with its dual (the
maximin LP of Lectures 3-4; the same construction as a Stackelberg security game).

Assumption: the progress cap Q <= G - C is slack this round (the remaining need exceeds what B
can produce in one round, alpha_o * budget). With the cap binding, B's payoff is no longer
linear in x and the single-LP form does not hold; `cap_slack` reports which case applies.
At the last round (t = T), v = kappa = 0, so U is just expected progress.
"""
from __future__ import annotations

import math
from dataclasses import dataclass

import numpy as np
from scipy.optimize import linprog

from . import engine as E

N = E.N


@dataclass
class StageSolution:
    value: float           # B's payoff at equilibrium (A's minimax value)
    pi: np.ndarray         # inspection marginals
    atk: np.ndarray        # strike marginals
    beta: float            # blockade probability
    p_inspect: float
    p_strike: float
    cap_slack: bool        # True if the single-LP form is exact for this state
    set_probs: dict = None # with remote_access: probability of each inspection set (0-based tuple)


def round_coeffs(params: dict, t: int):
    """v (stock value this round) and kappa (heat price) for round t, as in B's LP."""
    v = E.worth(params, t)
    kappa = params['heat_aversion'] * E.worth(params, t + 1)
    return v, kappa


def _imports_total(p):
    return p['import_amount'] * len(E.IMPORT_NODES)


def solve_stage(params: dict, m, t: int, need: float = math.inf, strike_cost: float = 0.0) -> StageSolution:
    """A's minimax mix of inspections, strikes and blockade for stock m in round t.
    ``value`` is B's payoff at the solution (it excludes A's strike cost)."""
    p = dict(E.DEFAULTS, **params)
    v, kappa = round_coeffs(p, t)
    ao, ak = p['alpha_open'], p['alpha_covert']
    do, dk, ds = p['penalty_open'], p['penalty_covert'], p['penalty_idle']
    eta, c = E.HEAT_COVERT, p['c_trans']
    strikes = bool(p['allow_strikes'])

    e = E.exposure(p)                       # damage share per facility (hardened inland sites)
    cap = p.get('site_cap', 0) or 0         # per-facility research cap (dual nu_i)
    hs = E.heat_scale(p)                    # quieter remote sites

    # Variables: pi (N), a (N), beta, P_I, P_S, lambda (N, free), mu (>= 0), nu (N, >= 0)
    PI, A, BETA, PINS, PSTR = 0, N, 2 * N, 2 * N + 1, 2 * N + 2
    LAM, MU, NU = 2 * N + 3, 3 * N + 3, 3 * N + 4
    # With remote_access, inspection sets have different sizes, so A's mix over them is explicit:
    # one variable x_S per set, and pi_i = sum of x_S over sets S containing i.
    sets = E.inspection_sets(True) if p.get('remote_access') else None
    XS = 4 * N + 4
    nv = XS + (len(sets) if sets else 0)

    obj = np.zeros(nv)
    obj[LAM:LAM + N] = m
    obj[MU] = p['budget']
    obj[NU:NU + N] = cap
    obj[BETA] = -v * _imports_total(p)          # constant v*I*|P| added back below
    # Optional political/escalation cost of a strike to A, in B-payoff units. With a cost the
    # round is no longer zero-sum; the LP then gives A's best commitment (B best-responds to x).
    obj[PSTR] = strike_cost

    A_ub, b_ub = [], []

    def dual_row(const, coef_pi, coef_a, lam_i, with_mu):
        """lambda_i (+ mu) >= const + coef_pi . pi + coef_a . a  ->  standard <= row."""
        row = np.zeros(nv)
        for j, cval in coef_pi.items():
            row[PI + j] += cval
        for j, cval in coef_a.items():
            row[A + j] += cval
        row[LAM + lam_i] -= 1
        if with_mu:
            row[MU] -= 1
            row[NU + lam_i] -= 1
        A_ub.append(row)
        b_ub.append(-const)

    no_lab = set(i - 1 for i in E.IMPORT_NODES) if p.get('inland_labs') else set()
    val = E.stock_value(p)                  # value multiplier of stock kept at each facility
    for i in range(N):
        lab = i not in no_lab
        # open research at i
        vi = v * val[i]
        if lab: dual_row(ao + vi - kappa * hs[i], {i: -ao - vi * e[i] * do}, {i: -ao - vi * e[i]}, i, True)
        # covert research at i
        if lab: dual_row(ak + vi - kappa * eta * hs[i], {i: -vi * e[i] * dk}, {i: -ak - vi * e[i]}, i, True)
        # deep covert research at i (third level): no heat
        if p.get('deep_covert') and lab:
            dual_row(p['alpha_deep'] + vi, {i: -vi * e[i] * p['penalty_deep']}, {i: -p['alpha_deep'] - vi * e[i]}, i, True)
        # idle storage at i
        dual_row(vi, {i: -vi * e[i] * ds}, {i: -vi * e[i]}, i, False)
        # shipments out of i (to each neighbour w)
        for w in E.NEIGHBORS[i + 1]:
            vw = v * val[w - 1]
            dual_row(vw - c, {w - 1: -vw * e[w - 1] * ds}, {i: -vw * e[i]}, i, False)

    A_eq, b_eq = [], []
    if sets is None:
        for i in range(N):                   # pi_i <= P_I
            row = np.zeros(nv)
            row[PI + i] = 1
            row[PINS] = -1
            A_ub.append(row)
            b_ub.append(0.0)
        row = np.zeros(nv); row[PI:PI + N] = 1; row[PINS] = -3; A_eq.append(row); b_eq.append(0.0)
    else:
        for i in range(N):                   # pi_i = sum of x_S over S containing i
            row = np.zeros(nv); row[PI + i] = 1
            for k, S in enumerate(sets):
                if i in S:
                    row[XS + k] = -1
            A_eq.append(row); b_eq.append(0.0)
        row = np.zeros(nv); row[PINS] = -1; row[XS:] = 1; A_eq.append(row); b_eq.append(0.0)
    row = np.zeros(nv); row[[PINS, PSTR, BETA]] = 1; A_eq.append(row); b_eq.append(1.0)
    row = np.zeros(nv); row[A:A + N] = 1; row[PSTR] = -1; A_eq.append(row); b_eq.append(0.0)

    bounds = [(0, None)] * nv
    for i in range(N):
        bounds[LAM + i] = (None, None)
        if not cap:
            bounds[NU + i] = (0, 0)
    if not strikes:
        for i in range(N):
            bounds[A + i] = (0, 0)
        bounds[PSTR] = (0, 0)

    res = linprog(obj, A_ub=np.array(A_ub), b_ub=b_ub, A_eq=np.array(A_eq), b_eq=b_eq,
                  bounds=bounds, method='highs')
    if res.status != 0:
        raise RuntimeError(f'stage LP failed: {res.message}')
    x = res.x
    value = res.fun + v * _imports_total(p) - strike_cost * x[PSTR]
    clean = lambda z: np.where(np.abs(z) < 1e-10, 0.0, z)   # noqa: E731
    return StageSolution(
        value=float(value), pi=clean(x[PI:PI + N]), atk=clean(x[A:A + N]),
        beta=float(max(0.0, x[BETA])), p_inspect=float(x[PINS]), p_strike=float(x[PSTR]),
        cap_slack=need > p['alpha_open'] * p['budget'],
        set_probs=({S: float(max(0.0, x[XS + k])) for k, S in enumerate(sets)} if sets else None))


def b_best_response(params: dict, m, t: int, pi, atk, beta, need: float = math.inf):
    """B's best payoff U against A's marginals, and its expected progress, by solving B's own
    round LP (the site's LP, without caution inflation) and adding the import value."""
    p = dict(E.DEFAULTS, **params)
    v, kappa = round_coeffs(p, t)
    plan = E.RoundPlan(m=list(m), pi=list(pi), atk=list(atk), v=v, heat_cost=kappa,
                       need=min(need, 1e9), budget=p['budget'], alpha_open=p['alpha_open'],
                       alpha_covert=p['alpha_covert'], penalty_open=p['penalty_open'],
                       penalty_covert=p['penalty_covert'], penalty_idle=p['penalty_idle'],
                       c_trans=p['c_trans'],
                       exposure=E.exposure(p) if p.get('inland_hardening') else None,
                       site_cap=p.get('site_cap', 0) or 0,
                       heat_scale=E.heat_scale(p) if p.get('remote_heat', 1.0) != 1.0 else None,
                       deep=(p['alpha_deep'], p['penalty_deep']) if p.get('deep_covert') else None,
                       no_lab=list(E.IMPORT_NODES) if p.get('inland_labs') else None,
                       value=E.stock_value(p) if p.get('inland_labs') else None)
    e = E.exposure(p)
    val = E.stock_value(p)
    hs = E.heat_scale(p)
    o, k, s, z, flows = E.solve_b_levels(plan)
    progress = sum(p['alpha_open'] * max(0, 1 - pi[i] - atk[i]) * o[i] + p['alpha_covert'] * (1 - atk[i]) * k[i]
                   + p['alpha_deep'] * (1 - atk[i]) * z[i]
                   for i in range(N))
    progress = min(progress, need)
    kept = sum(val[i] * (max(0, 1 - e[i] * (atk[i] + pi[i] * p['penalty_open'])) * o[i]
               + max(0, 1 - e[i] * (atk[i] + pi[i] * p['penalty_covert'])) * k[i]
               + max(0, 1 - e[i] * (atk[i] + pi[i] * p['penalty_idle'])) * s[i]
               + max(0, 1 - e[i] * (atk[i] + pi[i] * p['penalty_deep'])) * z[i]) for i in range(N))
    ship = sum((v * val[w - 1] * max(0, 1 - e[u - 1] * atk[u - 1] - e[w - 1] * pi[w - 1] * p['penalty_idle'])
                - p['c_trans']) * f
               for (u, w), f in flows.items())
    heat = kappa * sum(hs[i] * (o[i] + E.HEAT_COVERT * k[i]) for i in range(N))
    value = progress + v * kept + ship - heat + v * _imports_total(p) * (1 - beta)
    return dict(value=value, progress=progress, alloc=(o, k, s, flows), deep=z)


def triple_probs(pi, p_inspect):
    """A distribution over 3-facility sets with inclusion probabilities pi / P_I (systematic
    sampling). Returns {triple (0-based): probability}, summing to 1."""
    if p_inspect <= 1e-12:
        return {}
    w = np.clip(np.asarray(pi, float) / p_inspect, 0, 1)
    w = w * (3 / w.sum())
    cum = np.concatenate([[0.0], np.cumsum(w)])
    # u ~ U[0,1); facility i is chosen if some u + k (k = 0, 1, 2) lies in [cum_i, cum_{i+1})
    cuts = sorted({0.0, 1.0} | {float(x - math.floor(x)) for x in cum if 0 < x - math.floor(x) < 1})
    out = {}
    for lo, hi in zip(cuts[:-1], cuts[1:]):
        if hi - lo < 1e-15:
            continue
        u = (lo + hi) / 2
        chosen = tuple(sorted({int(np.searchsorted(cum, u + k, side='right')) - 1 for k in range(3)}))
        if len(chosen) == 3:
            out[chosen] = out.get(chosen, 0.0) + (hi - lo)
    tot = sum(out.values())
    return {S: pr / tot for S, pr in out.items()}


def marginals_to_actions(sol: StageSolution, actions) -> list:
    """Probabilities over the engine's action list that have the solution's marginals."""
    if sol.set_probs is not None:
        tp, scale = sol.set_probs, 1.0
    else:
        tp, scale = triple_probs(sol.pi, sol.p_inspect), sol.p_inspect
    probs = []
    for a in actions:
        if a.kind == 'inspect':
            probs.append(scale * tp.get(tuple(a.set), 0.0))
        elif a.kind == 'facility':
            probs.append(float(sol.atk[a.id - 1]))
        else:
            probs.append(sol.beta)
    tot = sum(probs)
    return [x / tot for x in probs]


def equilibrium_policy(full_info: bool = False, strike_cost: float = 0.0):
    """An A policy for the dynamic game: play the stage-game equilibrium every round.
    By default A solves it for its heat estimate of the stock (what it can observe);
    with full_info=True it uses the true stock (a benchmark, not something A could do)."""
    def policy(ctx):
        g = ctx.game
        m = g.m if full_info else ctx.m_hat
        need = g.params['breakout_goal'] - g.cum_p if full_info else math.inf
        sol = solve_stage(g.params, m, g.t, need, strike_cost)
        return marginals_to_actions(sol, g.actions)
    policy.__name__ = ('stage_eq_full_info' if full_info else 'stage_eq_heat') + (f'_cost{strike_cost:g}' if strike_cost else '')
    return policy
