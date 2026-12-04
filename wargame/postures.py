"""
Country B's postures: named ways of planning a round, used as B's strategy menu in the
Workshop 2 experiments. Each posture edits B's RoundPlan (wargame/engine.py) just before the
LP is solved, so every posture is still a constrained optimization, only with different goals
or limits. 'baseline' is the Workshop 1 report's B.
"""
from __future__ import annotations


def baseline(g, plan):
    """The report's LP, unchanged."""


def rush(g, plan):
    """Maximize this round's expected progress only: no value on leftover stock, no heat cost."""
    plan.v = 0.0
    plan.heat_cost = 0.0


def stealth(g, plan):
    """Keep a low signature: heat costs three times as much, so B leans on covert research."""
    plan.heat_cost *= 3


def cautious(g, plan):
    """Plan as if A's inspections and strikes were twice as likely as predicted (gamma = 2)."""
    plan.pi = [min(1.0, 2 * x) for x in plan.pi]
    plan.atk = [min(1.0, 2 * x) for x in plan.atk]


def stash_surge(g, plan):
    """Covert research only for the first quarter of the game, then all-out open research."""
    if g.t <= g.params["rounds"] // 4:
        plan.open_cap = 0.0
    else:
        rush(g, plan)


POSTURES = {f.__name__: f for f in (baseline, rush, stealth, cautious, stash_surge)}
