import random

from wargame import engine as E
from wargame import markov_game as MG


def test_round_payoff_is_progress_plus_bonus():
    g = E.new_game(dict(seed=4, a_type='H'))
    total = 0.0
    while not g.done:
        r, done = MG.play_round(g, 0, 0)
        total += r
    assert total == g.cum_p + (MG.BREAKOUT_BONUS if g.end_round else 0.0)


def test_states_are_in_range():
    g = E.new_game(dict(seed=5, a_type='H'))
    while not g.done:
        stage, pace, stock = MG.state_of(g)
        assert 0 <= stage < MG.STAGES and 0 <= pace <= len(MG.PACE_BINS) and 0 <= stock <= len(MG.STOCK_BINS)
        MG.play_round(g, 2, 1)


def test_decentralized_mixes_are_distributions():
    a, b = MG.DecentralizedQ(3), MG.DecentralizedQ(4)
    MG.train(a, b, 20, log_every=10)
    for x in a.Q:
        assert abs(sum(a.policy(x)) - 1) < 1e-9 and abs(sum(a.average(x)) - 1) < 1e-9


def test_training_is_reproducible():
    runs = []
    for _ in range(2):
        a, b = MG.NaiveQ(3), MG.NaiveQ(4)
        runs.append(MG.train(a, b, 20, rng_seed=3, log_every=10))
    assert runs[0] == runs[1]
