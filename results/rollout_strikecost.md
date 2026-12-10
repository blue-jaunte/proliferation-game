# Rollout, strike cost 100, budget 100

Setting: single A (ϕ = 0.7, no types; B knows A's policy), **B's budget 100 and a strike cost of 100** (in units of B progress) for A. The strike cost enters A's one-round equilibrium LP, rollout's and policy iteration's cost (1000 × breakout + B's final progress + 100 × strikes) and the anticipating A's action value; the heat rule is unchanged. Site engine (js/sim.js), baseline B unless noted, seeds 1–100.

| Real B | A policy | Breakouts / 100 | Mean progress | Removed | Strikes | A cost |
|---|---|---|---|---|---|---|
| baseline | Heat rule | 84 | 985 | 335 | 4.5 | 2280 |
| baseline | Rollout of the heat rule, K=1 | 88 | 989 | 242 | 2.2 | 2085 |
| baseline | Rollout of the heat rule, K=3 | 92 | 991 | 219 | 1.6 | 2074 |
| baseline | Rollout of the heat rule, K=5 | 91 | 995 | 206 | 1.5 | 2058 |
| baseline | Rollout of the heat rule from the true stock, K=3 | 27 | 874 | 383 | 3.8 | 1526 |
| baseline | Rollout of the one-round equilibrium, K=3 | 52 | 943 | 371 | 2.3 | 1696 |
| baseline | One-round equilibrium (no rollout) | 33 | 932 | 413 | 0.4 | 1306 |
| rush | Heat rule | 46 | 944 | 437 | 4.5 | 1859 |
| rush | Rollout (heat), right model of B | 35 | 852 | 420 | 2.0 | 1406 |
| rush | Rollout (heat), assumes baseline B | 78 | 980 | 366 | 1.5 | 1911 |
