# One round in depth: seed 1, H-type A, start of round 7

B has 493 progress and 208 units of stock. B plans against the heat rule; this round A actually played **inspect:1,4,5** and removed 8.1.

| Facility | True stock | Heat | A's heat estimate | B ships out this round |
|---|---|---|---|---|
| F1 | 38 | 43.8 | 52 | 0 |
| F2 | 5 | 16.4 | 19 | 0 |
| F3 | 5 | 10.9 | 13 | 0 |
| F4 | 62 | 19.9 | 24 | 19 |
| F5 | 89 | 51.0 | 60 | 89 |
| F6 | 9 | 17.0 | 20 | 0 |
| F7 | 0 | 12.0 | 14 | 0 |
| F8 | 0 | 1.0 | 1 | 0 |
| F9 | 0 | 3.3 | 4 | 0 |
| F10 | 0 | 0.0 | 0 | 0 |

A's marginals (inspection probability / strike probability) by facility:

| A policy | F1 | F2 | F3 | F4 | F5 | F6 | F7 | F8 | F9 | F10 | Blockade |
|---|---|---|---|---|---|---|---|---|---|---|---|
| Heat rule, Low type | 0.39 / 0.00 | 0.00 / 0.00 | 0.00 / 0.00 | 0.39 / 0.00 | 0.39 / 0.26 | 0.00 / 0.00 | 0.00 / 0.00 | 0.00 / 0.00 | 0.00 / 0.00 | 0.00 / 0.00 | 0.35 |
| Heat rule, High type | 0.80 / 0.00 | 0.00 / 0.00 | 0.00 / 0.00 | 0.80 / 0.00 | 0.80 / 0.18 | 0.00 / 0.00 | 0.00 / 0.00 | 0.00 / 0.00 | 0.00 / 0.00 | 0.00 / 0.00 | 0.01 |
| Equilibrium on heat estimate | 0.50 / 0.00 | 0.50 / 0.00 | 0.30 / 0.00 | 0.40 / 0.00 | 0.50 / 0.00 | 0.50 / 0.00 | 0.30 / 0.00 | 0.00 / 0.00 | 0.00 / 0.00 | 0.00 / 0.00 | 0.00 |
| Equilibrium on true stock | 0.33 / 0.00 | 0.33 / 0.00 | 0.22 / 0.00 | 0.33 / 0.00 | 0.43 / 0.27 | 0.33 / 0.00 | 0.22 / 0.00 | 0.00 / 0.00 | 0.00 / 0.00 | 0.00 / 0.00 | 0.00 |

B's best response to each (B knows A's mix):

| A policy | P(inspect) | P(strike) | P(blockade) | B best-response progress | B payoff |
|---|---|---|---|---|---|
| Heat rule, Low type | 0.39 | 0.26 | 0.35 | 47.4 | 361.5 |
| Heat rule, High type | 0.80 | 0.18 | 0.01 | 47.4 | 375.9 |
| Equilibrium on heat estimate | 1.00 | 0.00 | 0.00 | 35.0 | 358.4 |
| Equilibrium on true stock | 0.73 | 0.27 | 0.00 | 37.2 | 323.3 |
