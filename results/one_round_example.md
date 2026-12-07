# One round in depth: seed 40, H-type A, start of round 7

B has 379 progress and 243 units of stock. B plans against the heat rule; this round A actually played **inspect:2,3,7** and removed 0.0.

| Facility | True stock | Heat | A's heat estimate | B ships out this round |
|---|---|---|---|---|
| F1 | 18 | 9.2 | 20 | 0 |
| F2 | 110 | 28.4 | 60 | 110 |
| F3 | 5 | 13.8 | 29 | 5 |
| F4 | 68 | 5.0 | 11 | 0 |
| F5 | 0 | 8.4 | 18 | 0 |
| F6 | 0 | 0.0 | 0 | 0 |
| F7 | 42 | 46.4 | 98 | 42 |
| F8 | 0 | 0.5 | 1 | 0 |
| F9 | 0 | 1.5 | 3 | 0 |
| F10 | 1 | 1.1 | 2 | 0 |

A's marginals (inspection probability / strike probability) by facility:

| A policy | F1 | F2 | F3 | F4 | F5 | F6 | F7 | F8 | F9 | F10 | Blockade |
|---|---|---|---|---|---|---|---|---|---|---|---|
| Heat rule, Low type | 0.00 / 0.00 | 0.45 / 0.00 | 0.45 / 0.00 | 0.00 / 0.00 | 0.00 / 0.00 | 0.00 / 0.00 | 0.45 / 0.34 | 0.00 / 0.00 | 0.00 / 0.00 | 0.00 / 0.00 | 0.21 |
| Heat rule, High type | 0.00 / 0.00 | 0.73 / 0.00 | 0.73 / 0.00 | 0.00 / 0.00 | 0.00 / 0.00 | 0.00 / 0.00 | 0.73 / 0.27 | 0.00 / 0.00 | 0.00 / 0.00 | 0.00 / 0.00 | 0.00 |
| Equilibrium on heat estimate | 0.00 / 0.00 | 0.10 / 0.00 | 0.10 / 0.00 | 0.00 / 0.00 | 0.00 / 0.00 | 0.00 / 0.00 | 0.10 / 0.90 | 0.00 / 0.00 | 0.00 / 0.00 | 0.00 / 0.00 | 0.00 |
| Equilibrium on true stock | 0.00 / 0.00 | 0.18 / 0.74 | 0.00 / 0.00 | 0.26 / 0.00 | 0.08 / 0.00 | 0.00 / 0.00 | 0.26 / 0.00 | 0.00 / 0.00 | 0.00 / 0.00 | 0.00 / 0.00 | 0.00 |

B's best response to each (B knows A's mix):

| A policy | P(inspect) | P(strike) | P(blockade) | B best-response progress | B payoff |
|---|---|---|---|---|---|
| Heat rule, Low type | 0.45 | 0.34 | 0.21 | 80.0 | 469.1 |
| Heat rule, High type | 0.73 | 0.27 | 0.00 | 80.0 | 479.5 |
| Equilibrium on heat estimate | 0.10 | 0.90 | 0.00 | 80.0 | 434.4 |
| Equilibrium on true stock | 0.26 | 0.74 | 0.00 | 65.6 | 314.3 |
