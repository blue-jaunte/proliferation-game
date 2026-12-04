from wargame import engine as E
from wargame.rollout import candidates, rollout_policy


def test_rollout_picks_a_candidate_and_leaves_the_game_untouched():
    g = E.new_game(dict(seed=2, a_type='L'))
    E.step(g)
    before = (list(g.m), list(g.h), g.cum_p, g.t, g.q, len(g.history))
    pol = rollout_policy(samples=1, seed=2)
    m_hat = E.heat_estimate(g.M, g.h)
    ctx = E.AContext(g, m_hat, [], [], E.heat_rule_probs(g.params, m_hat, g.phi(), g.actions)[0])
    probs = pol(ctx)
    assert sum(probs) == 1 and max(probs) == 1
    assert probs.index(1) in pol.last_scores
    assert set(candidates(ctx)) <= set(pol.last_scores)
    assert (list(g.m), list(g.h), g.cum_p, g.t, g.q, len(g.history)) == before
