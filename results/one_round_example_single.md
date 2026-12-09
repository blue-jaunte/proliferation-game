# One round in depth: seed 40, H-type A, start of round 7

B has 346 progress and 225 units of stock. B plans against the heat rule; this round A actually played **inspect:2,3,5** and removed 12.1.

| Facility | True stock | Heat | A's heat estimate | B ships out this round |
|---|---|---|---|---|
| F1 | 20 | 3.4 | 13 | 0 |
| F2 | 87 | 20.1 | 78 | 0 |
| F3 | 5 | 14.1 | 55 | 5 |
| F4 | 71 | 5.0 | 20 | 0 |
| F5 | 0 | 8.4 | 33 | 0 |
| F6 | 0 | 0.0 | 0 | 0 |
| F7 | 38 | 1.7 | 7 | 0 |
| F8 | 0 | 1.0 | 4 | 0 |
| F9 | 0 | 1.5 | 6 | 0 |
| F10 | 4 | 2.2 | 9 | 0 |

A's marginals (inspection probability / strike probability) by facility:

| A policy | F1 | F2 | F3 | F4 | F5 | F6 | F7 | F8 | F9 | F10 | Blockade |
|---|---|---|---|---|---|---|---|---|---|---|---|
| Heat rule, Low type | 0.00 / 0.00 | 0.44 / 0.29 | 0.44 / 0.00 | 0.00 / 0.00 | 0.44 / 0.00 | 0.00 / 0.00 | 0.00 / 0.00 | 0.00 / 0.00 | 0.00 / 0.00 | 0.00 / 0.00 | 0.27 |
| Heat rule, High type | 0.00 / 0.00 | 0.81 / 0.18 | 0.81 / 0.00 | 0.00 / 0.00 | 0.81 / 0.00 | 0.00 / 0.00 | 0.00 / 0.00 | 0.00 / 0.00 | 0.00 / 0.00 | 0.00 / 0.00 | 0.00 |
| Equilibrium on heat estimate | 0.00 / 0.00 | 0.29 / 0.69 | 0.26 / 0.00 | 0.19 / 0.00 | 0.19 / 0.00 | 0.00 / 0.00 | 0.00 / 0.00 | 0.00 / 0.00 | 0.00 / 0.00 | 0.00 / 0.00 | 0.00 |
| Equilibrium on true stock | 0.16 / 0.00 | 0.10 / 0.74 | 0.00 / 0.00 | 0.26 / 0.00 | 0.00 / 0.00 | 0.00 / 0.00 | 0.26 / 0.00 | 0.00 / 0.00 | 0.00 / 0.00 | 0.00 / 0.00 | 0.00 |

B's best response to each (B knows A's mix):

| A policy | P(inspect) | P(strike) | P(blockade) | B best-response progress | B payoff |
|---|---|---|---|---|---|
| Heat rule, Low type | 0.44 | 0.29 | 0.27 | 80.0 | 394.1 |
| Heat rule, High type | 0.81 | 0.18 | 0.00 | 22.9 | 387.6 |
| Equilibrium on heat estimate | 0.31 | 0.69 | 0.00 | 76.5 | 340.2 |
| Equilibrium on true stock | 0.26 | 0.74 | 0.00 | 63.8 | 318.8 |
