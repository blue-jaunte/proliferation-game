import pytest

from wargame import engine as E
from wargame import intel_types as IT


def test_every_type_gives_every_action_positive_probability():
    g = E.new_game(dict(seed=1))
    E.step(g)
    m_hat = E.heat_estimate(g.M, g.h)
    for w in IT.DEFAULT_TYPES:
        probs = IT.nested_logit(g.params, IT.type_estimate(g, m_hat, w), g.actions, 10, 5)
        assert sum(probs) == pytest.approx(1)
        assert min(probs) > 0


def test_beliefs_are_distributions_and_known_stays_put():
    g, it = IT.play(3, 0.5, 'bayes')
    for b in it.beliefs:
        assert sum(b) == pytest.approx(1)
    g, it = IT.play(3, 0.5, 'known')
    assert all(b[it.k_true] == 1 for b in it.beliefs)
