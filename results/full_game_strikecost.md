# Full game, strike cost 100, budget 100

Setting: single A (ϕ = 0.7, no types; B knows A's policy), **B's budget 100 and a strike cost of 100** (in units of B progress) for A. The strike cost enters A's one-round equilibrium LP, rollout's and policy iteration's cost (1000 × breakout + B's final progress + 100 × strikes) and the anticipating A's action value; the heat rule is unchanged. Site engine (js/sim.js), baseline B unless noted, seeds 1–100.

| A policy | Breakouts / 100 | Mean progress | Removed | Strikes / inspect / blockade rounds | A cost (1000·breakout + progress + 100·strikes) |
|---|---|---|---|---|---|
| Heat rule | 84 | 985 | 335 | 4.5 / 9.6 / 1.9 | 2280 |
| One-round equilibrium (strike cost 100 in the LP) | 33 | 932 | 413 | 0.4 / 15.7 / 3.4 | 1306 |
| Equilibrium on the true stock (benchmark) | 15 | 859 | 432 | 0.4 / 12.8 / 6.6 | 1051 |
| For reference: equilibrium that ignores the cost (free strikes in the LP) | 1 | 719 | 469 | 12.1 / 7.9 / 0.0 | 1940 |

Strike-cost sweep at budget 80 (equilibrium A): cost 0 → 0 breakouts, 50 → 1, 100 → 6, 150–400 → 3. A strike cost alone cannot lift the equilibrium off zero: it stops striking and inspects/blockades instead. Budget 90 + cost 100: equilibrium 10, heat 66; budget 95: 22 / 80; budget 100: 33 / 84.
