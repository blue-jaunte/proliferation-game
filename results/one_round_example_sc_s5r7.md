# One round in depth: seed 5, H-type A, start of round 7

B has 376 progress and 76 units of stock. B plans against the heat rule; this round A actually played **inspect:2,3,6** and removed 5.0.

| Facility | True stock | Heat | A's heat estimate | B ships out this round |
|---|---|---|---|---|
| F1 | 5 | 0.0 | 0 | 0 |
| F2 | 25 | 26.4 | 24 | 0 |
| F3 | 15 | 14.5 | 13 | 0 |
| F4 | 0 | 0.0 | 0 | 0 |
| F5 | 8 | 10.1 | 9 | 0 |
| F6 | 10 | 16.4 | 15 | 0 |
| F7 | 13 | 12.8 | 12 | 0 |
| F8 | 0 | 3.0 | 3 | 0 |
| F9 | 0 | 0.5 | 0 | 0 |
| F10 | 0 | 0.0 | 0 | 0 |

A's marginals (inspection probability / strike probability) by facility:

| A policy | F1 | F2 | F3 | F4 | F5 | F6 | F7 | F8 | F9 | F10 | Blockade |
|---|---|---|---|---|---|---|---|---|---|---|---|
| Heat rule, Low type | 0.00 / 0.00 | 0.23 / 0.20 | 0.23 / 0.00 | 0.00 / 0.00 | 0.00 / 0.00 | 0.23 / 0.00 | 0.00 / 0.00 | 0.00 / 0.00 | 0.00 / 0.00 | 0.00 / 0.00 | 0.56 |
| Heat rule, High type | 0.00 / 0.00 | 0.47 / 0.29 | 0.47 / 0.00 | 0.00 / 0.00 | 0.00 / 0.00 | 0.47 / 0.00 | 0.00 / 0.00 | 0.00 / 0.00 | 0.00 / 0.00 | 0.00 / 0.00 | 0.24 |
| Equilibrium on heat estimate | 0.00 / 0.00 | 0.26 / 0.00 | 0.26 / 0.00 | 0.00 / 0.00 | 0.26 / 0.00 | 0.26 / 0.00 | 0.26 / 0.00 | 0.00 / 0.00 | 0.00 / 0.00 | 0.00 / 0.00 | 0.57 |
| Equilibrium on true stock | 0.26 / 0.00 | 0.26 / 0.00 | 0.26 / 0.00 | 0.00 / 0.00 | 0.26 / 0.00 | 0.26 / 0.00 | 0.26 / 0.00 | 0.00 / 0.00 | 0.00 / 0.00 | 0.00 / 0.00 | 0.49 |

B's best response to each (B knows A's mix):

| A policy | P(inspect) | P(strike) | P(blockade) | B best-response progress | B payoff |
|---|---|---|---|---|---|
| Heat rule, Low type | 0.23 | 0.20 | 0.56 | 52.1 | 170.8 |
| Heat rule, High type | 0.47 | 0.29 | 0.24 | 41.0 | 171.6 |
| Equilibrium on heat estimate | 0.43 | 0.00 | 0.57 | 57.9 | 166.4 |
| Equilibrium on true stock | 0.51 | 0.00 | 0.49 | 54.6 | 165.5 |
