import numpy as np
import pytest

from wargame.fictitious_play import fictitious_play, minimax


def test_matching_pennies():
    P = [[1, -1], [-1, 1]]
    v, x, y = minimax(P)
    assert v == pytest.approx(0) and x == pytest.approx([0.5, 0.5]) and y == pytest.approx([0.5, 0.5])
    h = fictitious_play(P, iters=4000, init_a=[3, 0.1], init_b=[0.1, 2])
    assert h['gap'][-1] < 0.05
    assert h['x'][-1] == pytest.approx([0.5, 0.5], abs=0.02)


def test_gap_brackets_the_value():
    rng = np.random.default_rng(0)
    P = rng.random((5, 4))
    v, _, _ = minimax(P)
    h = fictitious_play(P, iters=3000, record_every=100)
    for up, lo in zip(h['upper'], h['lower']):
        assert lo - 1e-12 <= v <= up + 1e-12
    assert h['gap'][-1] < 0.05
