# Anticipate some of the time vs a learning B, single A

Single A: the report's High type (ϕ = 0.7, ζ = 10); B is told A's type (b_belief = known, no Bayes updates). Site engine (js/sim.js), budget 80, baseline B unless noted, seeds 1–100 (100 games per cell).

λ = share of rounds A plays the anticipating action (heat rule otherwise). With b_learns, B holds a belief (prior 0.1) that A anticipates and updates it by Bayes' rule.

| λ | B learns: breakouts / 100 | progress | B doesn't learn: breakouts / 100 | progress |
|---|---|---|---|---|
| 0 | 51 | 940 | 49 | 926 |
| 0.1 | 22 | 831 | 38 | 899 |
| 0.25 | 7 | 747 | 7 | 798 |
| 0.4 | 1 | 743 | 4 | 730 |
| 0.5 | 7 | 788 | 0 | 636 |
| 0.75 | 18 | 870 | 0 | 519 |
| 0.9 | 42 | 913 | 0 | 446 |
| 1 | 65 | 970 | 0 | 398 |

- vs learning B, One-round equilibrium: 0 breakouts / 100, progress 612

- vs learning B, Level-2 anticipation: 0 breakouts / 100, progress 351
