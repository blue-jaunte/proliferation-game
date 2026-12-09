# One round in depth: seed 1, H-type A, start of round 11

B has 780 progress and 292 units of stock. B plans against the heat rule; this round A actually played **inspect:1,3,7** and removed 0.0.

| Facility | True stock | Heat | A's heat estimate | B ships out this round |
|---|---|---|---|---|
| F1 | 5 | 37.9 | 62 | 5 |
| F2 | 5 | 9.2 | 15 | 0 |
| F3 | 143 | 38.1 | 63 | 143 |
| F4 | 0 | 24.3 | 40 | 0 |
| F5 | 89 | 6.7 | 11 | 0 |
| F6 | 0 | 0.5 | 1 | 0 |
| F7 | 50 | 52.5 | 87 | 50 |
| F8 | 0 | 7.2 | 12 | 0 |
| F9 | 0 | 0.6 | 1 | 0 |
| F10 | 0 | 0.1 | 0 | 0 |

A's marginals (inspection probability / strike probability) by facility:

| A policy | F1 | F2 | F3 | F4 | F5 | F6 | F7 | F8 | F9 | F10 | Blockade |
|---|---|---|---|---|---|---|---|---|---|---|---|
| Heat rule, Low type | 0.56 / 0.00 | 0.00 / 0.00 | 0.56 / 0.00 | 0.00 / 0.00 | 0.00 / 0.00 | 0.00 / 0.00 | 0.56 / 0.25 | 0.00 / 0.00 | 0.00 / 0.00 | 0.00 / 0.00 | 0.20 |
| Heat rule, High type | 0.94 / 0.00 | 0.00 / 0.00 | 0.94 / 0.00 | 0.00 / 0.00 | 0.00 / 0.00 | 0.00 / 0.00 | 0.94 / 0.06 | 0.00 / 0.00 | 0.00 / 0.00 | 0.00 / 0.00 | 0.00 |
| Equilibrium on heat estimate | 0.32 / 0.00 | 0.00 / 0.00 | 0.32 / 0.00 | 0.32 / 0.00 | 0.18 / 0.00 | 0.00 / 0.00 | 0.18 / 0.53 | 0.04 / 0.00 | 0.04 / 0.00 | 0.00 / 0.00 | 0.00 |
| Equilibrium on true stock | 0.00 / 0.00 | 0.00 / 0.00 | 0.23 / 0.68 | 0.09 / 0.00 | 0.32 / 0.00 | 0.00 / 0.00 | 0.32 / 0.00 | 0.00 / 0.00 | 0.00 / 0.00 | 0.00 / 0.00 | 0.00 |

B's best response to each (B knows A's mix):

| A policy | P(inspect) | P(strike) | P(blockade) | B best-response progress | B payoff |
|---|---|---|---|---|---|
| Heat rule, Low type | 0.56 | 0.25 | 0.20 | 80.0 | 401.7 |
| Heat rule, High type | 0.94 | 0.06 | 0.00 | 80.0 | 416.5 |
| Equilibrium on heat estimate | 0.47 | 0.53 | 0.00 | 66.5 | 339.4 |
| Equilibrium on true stock | 0.32 | 0.68 | 0.00 | 57.6 | 249.1 |
