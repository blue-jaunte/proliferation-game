import numpy as np
import pytest

from wargame import engine as E, stage_game as SG


def mid_game_state(seed, rounds=9):
    g = E.new_game(dict(seed=seed, a_type='L'))
    for _ in range(rounds):
        E.step(g)
    return g


@pytest.mark.parametrize('seed', [1, 2, 3])
@pytest.mark.parametrize('t', [10, 20])
def test_minimax_value_equals_b_best_response(seed, t):
    """Strong duality: B's best response to A's equilibrium mix earns exactly the LP value."""
    g = mid_game_state(seed)
    sol = SG.solve_stage(g.params, g.m, t)
    br = SG.b_best_response(g.params, g.m, t, sol.pi, sol.atk, sol.beta)
    assert br['value'] == pytest.approx(sol.value, abs=1e-5)


@pytest.mark.parametrize('seed', [1, 2, 3])
def test_heat_rule_is_no_better_than_equilibrium(seed):
    g = mid_game_state(seed)
    sol = SG.solve_stage(g.params, g.m, g.t)
    m_hat = E.heat_estimate(g.M, g.h)
    for phi in (g.params['phi_low'], g.params['phi_high']):
        pr, _ = E.heat_rule_probs(g.params, m_hat, phi, g.actions)
        pi, atk = E.marginals(g.actions, pr)
        br = SG.b_best_response(g.params, g.m, g.t, pi, atk, pr[-1])
        assert br['value'] >= sol.value - 1e-6


@pytest.mark.parametrize('seed', [1, 2, 3, 4])
def test_marginals_decompose_into_actions(seed):
    g = mid_game_state(seed)
    sol = SG.solve_stage(g.params, g.m, g.t)
    probs = SG.marginals_to_actions(sol, g.actions)
    pi, atk = E.marginals(g.actions, probs)
    assert sum(probs) == pytest.approx(1)
    assert np.allclose(pi, sol.pi, atol=1e-9) and np.allclose(atk, sol.atk, atol=1e-9)
    assert probs[-1] == pytest.approx(sol.beta / (sol.beta + sol.p_inspect + sol.p_strike))


@pytest.mark.parametrize('extra', [dict(site_cap=20), dict(inland_hardening=0.5), dict(remote_heat=0.3), dict(deep_covert=1), dict(deep_covert=1, remote_access=1, site_cap=20), dict(inland_labs=1), dict(inland_labs=1, deep_covert=1),
                                   dict(site_cap=20, inland_hardening=0.5)])
@pytest.mark.parametrize('seed', [1, 2])
def test_duality_holds_with_spread_toggles(extra, seed):
    """The minimax LP still equals B's best response with the research cap / hardening on."""
    g = mid_game_state(seed)
    params = dict(g.params, **extra)
    sol = SG.solve_stage(params, g.m, 10)
    br = SG.b_best_response(params, g.m, 10, sol.pi, sol.atk, sol.beta)
    assert br['value'] == pytest.approx(sol.value, abs=1e-5)


@pytest.mark.parametrize('seed', [1, 2, 3])
def test_remote_access_equilibrium(seed):
    """With hard-to-reach remote sites, the explicit set mix has the LP's marginals, uses only
    allowed sets, and duality still holds."""
    g = mid_game_state(seed)
    params = dict(g.params, remote_access=1)
    sol = SG.solve_stage(params, g.m, 10)
    br = SG.b_best_response(params, g.m, 10, sol.pi, sol.atk, sol.beta)
    assert br['value'] == pytest.approx(sol.value, abs=1e-5)
    acts = E.action_list(True, True)
    probs = SG.marginals_to_actions(sol, acts)
    pi, atk = E.marginals(acts, probs)
    assert np.allclose(pi, sol.pi, atol=1e-6)
    assert sum(1 for i in sol.pi[6:]) and sum(sol.pi[6:]) <= sol.p_inspect + 1e-9
