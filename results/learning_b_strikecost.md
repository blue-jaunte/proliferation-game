# Anticipating A vs a learning B, strike cost 100, budget 100

Setting: single A (ϕ = 0.7, no types; B knows A's policy), **B's budget 100 and a strike cost of 100** (in units of B progress) for A. The strike cost enters A's one-round equilibrium LP, rollout's and policy iteration's cost (1000 × breakout + B's final progress + 100 × strikes) and the anticipating A's action value; the heat rule is unchanged. Site engine (js/sim.js), baseline B unless noted, seeds 1–100.

λ = share of rounds A plays the anticipating action (heat rule otherwise). With b_learns, B holds a belief (prior 0.1) that A anticipates and updates it by Bayes' rule.

| λ | B learns: breakouts / 100 | progress | B doesn't learn: breakouts / 100 | progress |
|---|---|---|---|---|
| 0 | 88 | 997 | 84 | 985 |
| 0.1 | 52 | 905 | 76 | 974 |
| 0.25 | 27 | 835 | 34 | 904 |
| 0.4 | 23 | 850 | 20 | 838 |
| 0.5 | 40 | 909 | 4 | 745 |
| 0.75 | 90 | 983 | 0 | 651 |
| 0.9 | 100 | 1002 | 0 | 560 |
| 1 | 100 | 1000 | 0 | 505 |

- vs learning B, one-round equilibrium: 21 breakouts / 100, progress 866
- vs learning B, level-2 anticipation: 0 breakouts / 100, progress 372
