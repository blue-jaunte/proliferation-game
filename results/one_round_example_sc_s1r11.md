# One round in depth: seed 1, H-type A, start of round 11

B has 771 progress and 202 units of stock. B plans against the heat rule; this round A actually played **strike:5** and removed 127.7.

| Facility | True stock | Heat | A's heat estimate | B ships out this round |
|---|---|---|---|---|
| F1 | 5 | 10.1 | 12 | 0 |
| F2 | 26 | 21.4 | 26 | 0 |
| F3 | 36 | 20.6 | 25 | -0 |
| F4 | 0 | 14.5 | 18 | 0 |
| F5 | 128 | 91.0 | 110 | 128 |
| F6 | 8 | 7.9 | 10 | 0 |
| F7 | 0 | 1.1 | 1 | 0 |
| F8 | 0 | 0.1 | 0 | 0 |
| F9 | 0 | 0.3 | 0 | 0 |
| F10 | 0 | 0.0 | 0 | 0 |

A's marginals (inspection probability / strike probability) by facility:

| A policy | F1 | F2 | F3 | F4 | F5 | F6 | F7 | F8 | F9 | F10 | Blockade |
|---|---|---|---|---|---|---|---|---|---|---|---|
| Heat rule, Low type | 0.00 / 0.00 | 0.34 / 0.00 | 0.34 / 0.00 | 0.00 / 0.00 | 0.34 / 0.44 | 0.00 / 0.00 | 0.00 / 0.00 | 0.00 / 0.00 | 0.00 / 0.00 | 0.00 / 0.00 | 0.22 |
| Heat rule, High type | 0.00 / 0.00 | 0.28 / 0.00 | 0.28 / 0.00 | 0.00 / 0.00 | 0.28 / 0.72 | 0.00 / 0.00 | 0.00 / 0.00 | 0.00 / 0.00 | 0.00 / 0.00 | 0.00 / 0.00 | 0.00 |
| Equilibrium on heat estimate | 0.32 / 0.00 | 0.32 / 0.00 | 0.32 / 0.00 | 0.32 / 0.00 | 0.47 / 0.25 | 0.32 / 0.00 | 0.18 / 0.00 | 0.00 / 0.00 | 0.00 / 0.00 | 0.00 / 0.00 | 0.00 |
| Equilibrium on true stock | 0.32 / 0.00 | 0.32 / 0.00 | 0.32 / 0.00 | 0.32 / 0.00 | 0.46 / 0.31 | 0.32 / 0.00 | 0.00 / 0.00 | 0.00 / 0.00 | 0.00 / 0.00 | 0.00 / 0.00 | 0.00 |

B's best response to each (B knows A's mix):

| A policy | P(inspect) | P(strike) | P(blockade) | B best-response progress | B payoff |
|---|---|---|---|---|---|
| Heat rule, Low type | 0.34 | 0.44 | 0.22 | 39.6 | 211.2 |
| Heat rule, High type | 0.28 | 0.72 | 0.00 | 60.1 | 176.2 |
| Equilibrium on heat estimate | 0.75 | 0.25 | 0.00 | 44.7 | 214.4 |
| Equilibrium on true stock | 0.69 | 0.31 | 0.00 | 56.9 | 204.0 |
