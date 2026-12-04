import pytest

from wargame import engine as E
from wargame.learning_inspector import learning_policy, play_learning


def test_heat_rule_reproduces_the_report():
    for seed in (1, 2):
        g0 = E.play(dict(seed=seed, a_type='L'))
        g1 = play_learning(dict(seed=seed, a_type='L'), 'heat')
        assert [r['action'] for r in g0.history] == [r['action'] for r in g1.history]


def test_research_is_read_exactly_from_heat():
    """r_i = h_i(now) - lambda h_i(before) recovers last round's o_i + eta k_i."""
    g = E.new_game(dict(seed=3, a_type='H'))
    pol = learning_policy('greedy', seed=3)
    for _ in range(6):
        E.step(g, pol)
        last = g.history[-1]
        if last['kind'] == 'facility':
            continue      # a strike resets the struck facility's heat
        E.heat_estimate(g.M, g.h)
        ctx = E.AContext(g, E.heat_estimate(g.M, g.h), [], [], [])
        pol(ctx)
        expect = [last['n_open'][i] + E.HEAT_COVERT * last['n_covert'][i] for i in range(E.N)]
        assert pol.last_r == pytest.approx(expect, abs=1e-9)
