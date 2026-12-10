# Rollout example: seed 5, start of round 7, K = 10

Single A (heat rule, ϕ = 0.7), B knows A's policy, budget 80. Rollout scores the best action of each mode by playing 10 futures after it (heat rule afterwards, B's LP every round). Cost of a future: 1000 × breakout + B's final progress.

B's progress at the start of round 7: 328.9.

| Candidate | Heat-rule probability | Breakouts (of 10) | Mean cost |
|---|---|---|---|
| inspect F2/F5/F10 | 0.42 | 7 | 1,678 |
| strike F2 | 0.27 | 1 | 985 |
| blockade | 0.31 | 2 | 1,080 |

Rollout plays **strike F2**. Reproduce: `node tools/rollout_example.js 5 7 10`. The site's Policy Rollout view (seed 5, round 7, K = 10) draws these futures.
