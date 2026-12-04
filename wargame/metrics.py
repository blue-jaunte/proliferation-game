"""Per-game summary metrics, in the same columns as the site's batch CSVs."""
from __future__ import annotations


def summarize(g) -> dict:
    p, hist = g.params, g.history
    kinds = [r['kind'] for r in hist]
    true_q = lambda q: q if g.type == 'H' else 1 - q   # noqa: E731
    to95 = next((r['round'] for r in hist if true_q(r['q_next']) >= 0.95), None)
    wrong95 = next((r['round'] for r in hist if true_q(r['q_next']) <= 0.05), None)
    return dict(
        zeta=p['zeta'], budget=p['budget'], b_belief=p['b_belief'], seed=p['seed'], a_type=g.type,
        breakout=int(g.cum_p >= p['breakout_goal']),
        end_round=g.end_round if g.end_round is not None else '',
        rounds=len(hist),
        progress=round(g.cum_p, 4), seized=round(g.cum_s, 4), destroyed=round(g.cum_d, 4),
        blocked=round(g.cum_b, 4),
        inspect_rounds=kinds.count('inspect'), strike_rounds=kinds.count('facility'),
        blockade_rounds=kinds.count('blockade'),
        rounds_to_95=to95 if to95 is not None else 'none',
        wrong_95_round=wrong95 if wrong95 is not None else 'none',
        final_q_true=round(true_q(g.q), 6),
    )
