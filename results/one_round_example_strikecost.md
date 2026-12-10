# One round in depth: seed 98, H-type A, start of round 7

B has 546 progress and 267 units of stock. B plans against the heat rule; this round A actually played **inspect:2,5,7** and removed 4.6.

| Facility | True stock | Heat | A's heat estimate | B ships out this round |
|---|---|---|---|---|
| F1 | 20 | 18.9 | 29 | 0 |
| F2 | 5 | 43.4 | 66 | 0 |
| F3 | 26 | 14.5 | 22 | 0 |
| F4 | 9 | 7.5 | 12 | 0 |
| F5 | 168 | 29.2 | 44 | 167 |
| F6 | 0 | 3.7 | 6 | 0 |
| F7 | 40 | 41.0 | 63 | 0 |
| F8 | 0 | 15.2 | 23 | 0 |
| F9 | 0 | 1.5 | 2 | 0 |
| F10 | 0 | 0.0 | 0 | 0 |

A's marginals (inspection probability / strike probability) by facility:

| A policy | F1 | F2 | F3 | F4 | F5 | F6 | F7 | F8 | F9 | F10 | Blockade |
|---|---|---|---|---|---|---|---|---|---|---|---|
| Heat rule, Low type | 0.00 / 0.00 | 0.49 / 0.23 | 0.00 / 0.00 | 0.00 / 0.00 | 0.49 / 0.00 | 0.00 / 0.00 | 0.49 / 0.00 | 0.00 / 0.00 | 0.00 / 0.00 | 0.00 / 0.00 | 0.28 |
| Heat rule, High type | 0.00 / 0.00 | 0.93 / 0.07 | 0.00 / 0.00 | 0.00 / 0.00 | 0.93 / 0.00 | 0.00 / 0.00 | 0.93 / 0.00 | 0.00 / 0.00 | 0.00 / 0.00 | 0.00 / 0.00 | 0.00 |
| Equilibrium on heat estimate | 0.36 / 0.00 | 0.36 / 0.00 | 0.36 / 0.00 | 0.26 / 0.00 | 0.36 / 0.00 | 0.26 / 0.00 | 0.36 / 0.00 | 0.26 / 0.00 | 0.26 / 0.00 | 0.16 / 0.00 | 0.00 |
| Equilibrium on true stock | 0.03 / 0.00 | 0.03 / 0.00 | 0.26 / 0.00 | 0.03 / 0.00 | 0.13 / 0.74 | 0.03 / 0.00 | 0.26 / 0.00 | 0.00 / 0.00 | 0.00 / 0.00 | 0.00 / 0.00 | 0.00 |

B's best response to each (B knows A's mix):

| A policy | P(inspect) | P(strike) | P(blockade) | B best-response progress | B payoff |
|---|---|---|---|---|---|
| Heat rule, Low type | 0.49 | 0.23 | 0.28 | 69.8 | 517.3 |
| Heat rule, High type | 0.93 | 0.07 | 0.00 | 70.1 | 522.5 |
| Equilibrium on heat estimate | 1.00 | 0.00 | 0.00 | 35.0 | 449.1 |
| Equilibrium on true stock | 0.26 | 0.74 | 0.00 | 81.4 | 294.1 |
