# Rollout example (strike cost): seed 5, round 7, K = 10

Settings: single A (heat rule, phi 0.7), B knows A's rule, budget 100, strike cost 100. Rollout scores the best action of each mode (inspect, strike, blockade) by playing K = 10 futures after it, with the heat rule afterwards.
Cost of one future: 1000 x breakout + B's final progress + 100 x A's strikes from round 7 on. Q-hat is the average over the 10 futures (lower is better for A).

State at round 7: B's progress so far 376.4.

| Candidate action | Heat-rule probability | Breakouts (of 10) | Mean final progress | Q-hat |
|---|---|---|---|---|
| Inspect F2/F3/F6 | 0.47 | 7 | 980 | 2,050 |
| Strike F2 | 0.29 | 4 | 947 | 1,887 |
| Blockade | 0.24 | 6 | 981 | 1,941 |

Rollout picks Strike F2 (lowest Q-hat), even though the heat rule's most likely action is the inspection.

Reproduce: NODE_PATH=<highs node_modules> node tools/rollout_example.js 5 7 10 (branch strike-cost).
