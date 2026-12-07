# Can A keep anticipating B? B learns by Bayes' rule

Site engine. Report defaults, budget 80, baseline B, seeds 1–100 per type. With b_learns, B holds a belief r (prior 0.1) that A is an anticipator. B can compute the anticipating action itself (from heat and total stock), plans against (1 − r) × heat-rule mix + r × that action, and updates r by Bayes' rule after A moves (anticipator plays its action with probability 0.95).

A policy anticipate_mix plays the anticipating action with probability λ and the heat rule otherwise (λ = 0 is the heat rule, λ = 1 always anticipates).

| λ (share of rounds A anticipates) | B learns: breakouts L / H | progress | B doesn't learn: breakouts L / H | progress |
|---|---|---|---|---|
| 0 | 62 / 50 | 941 | 66 / 44 | 940 |
| 0.1 | 41 / 25 | 866 | 33 / 32 | 892 |
| 0.25 | 23 / 3 | 791 | 11 / 12 | 801 |
| 0.4 | 25 / 1 | 790 | 1 / 2 | 703 |
| 0.5 | 28 / 6 | 813 | 2 / 0 | 636 |
| 0.75 | 45 / 20 | 896 | 0 / 0 | 491 |
| 0.9 | 56 / 39 | 933 | 0 / 0 | 407 |
| 1 | 61 / 61 | 966 | 0 / 0 | 367 |

- vs learning B, Heat rule: 62 / 50 breakouts, progress 941
- vs learning B, One-round equilibrium: 0 / 0 breakouts, progress 617
- vs learning B, Level-2 anticipation (A hits the plan B makes against its mixed prediction): 0 / 0 breakouts, progress 347

Always anticipating is identified after one round (mean r after round 1 = 0.97). The optimal share against a learning B is about 25–40%.
