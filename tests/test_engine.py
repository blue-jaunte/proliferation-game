"""The Python engine must reproduce the site's engine (js/sim.js).

The fixtures were written by tools/js_reference.js. Actions and breakout outcomes must match
exactly; stocks and progress may differ by solver tolerance (about 1e-6 per round, which can
grow a little over a game)."""
import json
import pathlib

import pytest

from wargame.engine import new_game, step, make_rng
from wargame import engine as E

FIX = pathlib.Path(__file__).parent / 'fixtures'
CASES = {'js_reference_zeta10.jsonl': {}, 'js_reference_greedy58.jsonl': dict(zeta=0, budget=58)}


def load(name):
    games = {}
    for line in open(FIX / name):
        r = json.loads(line)
        games.setdefault((r['seed'], r['a_type']), []).append(r)
    return games


@pytest.mark.parametrize('fixture', sorted(CASES))
def test_matches_site(fixture):
    for (seed, typ), rows in load(fixture).items():
        g = new_game(dict(CASES[fixture], seed=seed, a_type=typ))
        for r in rows:
            rec = step(g)
            assert rec is not None, (seed, typ, r['round'])
            assert rec['action'] == r['action'], (seed, typ, r['round'])
            assert rec['q_next'] == pytest.approx(r['q_next'], abs=1e-6)
            assert rec['cum_progress'] == pytest.approx(r['cum_progress'], abs=1e-2)
            assert g.m == pytest.approx(r['m_next'], abs=1e-2)
        assert step(g) is None, (seed, typ)


def test_rng_matches_js_mulberry32():
    # First draws of makeRng(1) in js/sim.js
    rng = make_rng(1)
    assert [round(rng(), 12) for _ in range(3)] == [0.627073940588, 0.002735721180, 0.527447039960]


def test_spread_toggles_off_leave_lp_unchanged():
    g = E.new_game(dict(seed=5, a_type='L'))
    E.step(g)
    pi, atk = [0.1] * E.N, [0.05] * E.N
    plan, _ = E.round_plan(g, pi, atk)
    assert plan.exposure is None and not plan.site_cap
    assert 'scap_' not in E.build_lp(plan)
    g2 = E.new_game(dict(seed=5, a_type='L', site_cap=20))
    E.step(g2)
    plan2, _ = E.round_plan(g2, pi, atk)
    assert 'scap_1:' in E.build_lp(plan2)


def test_remote_access_sets():
    sets = E.inspection_sets(True)
    assert len(sets) == 20 + 24
    for S in sets:
        far = sum(i >= 6 for i in S)
        assert (len(S) == 3 and far == 0) or (len(S) == 2 and far == 1)
    assert E.inspection_sets(False) == E.TRIPLES
