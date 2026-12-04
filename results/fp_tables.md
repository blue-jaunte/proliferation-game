Breakouts per 100 games (rows: A policy; columns: B posture). A minimizes, B maximizes.

| A policy | baseline | rush | stealth | cautious | stash_surge |
|---|---|---|---|---|---|
| heat rule, Low (report) | 66 | 87 | 55 | 48 | 17 |
| heat rule, High (report) | 44 | 29 | 39 | 43 | 0 |
| greedy heat rule, High | 91 | 100 | 85 | 81 | 5 |
| corrected heat reading | 9 | 14 | 5 | 6 | 0 |
| Thompson sampling | 2 | 15 | 3 | 6 | 0 |
| one-round equilibrium | 0 | 0 | 0 | 0 | 0 |
| always inspect | 100 | 0 | 99 | 98 | 0 |
| always strike | 0 | 41 | 0 | 0 | 0 |
| always blockade | 96 | 100 | 97 | 83 | 100 |

### doctrines

Minimax LP: value 29.1 breakouts per 100. A mixes: always inspect 29%, always strike 71%. B mixes: baseline 29%, rush 71%.

| start | gap after 10 | 100 | 1,000 | final | value bounds at end | A empirical mix at end | B empirical mix at end | switches in actual play, 2nd half |
|---|---|---|---|---|---|---|---|---|
| uniform counts | 16.8 | 5.0 | 1.7 | 0.31 | [28.8, 29.1] | always inspect 29%, always strike 71% | baseline 29%, rush 71% | 44 |
| random history 1 | 52.5 | 26.2 | 4.7 | 0.40 | [28.7, 29.1] | always inspect 29%, always strike 71% | baseline 30%, rush 70% | 39 |
| random history 2 | 40.8 | 26.5 | 5.8 | 0.50 | [28.9, 29.4] | always inspect 28%, always strike 71% | baseline 29%, rush 71% | 44 |
| random history 3 | 27.9 | 18.3 | 3.8 | 0.40 | [29.0, 29.4] | always inspect 29%, always strike 71% | baseline 29%, rush 71% | 44 |
| random history 4 | 59.8 | 32.4 | 6.5 | 0.49 | [29.0, 29.5] | always inspect 28%, always strike 72% | baseline 29%, rush 71% | 34 |

### heuristic menu

Minimax LP: value 14.0 breakouts per 100. A mixes: corrected heat reading 100%. B mixes: rush 100%.

| start | gap after 10 | 100 | 1,000 | final | value bounds at end | A empirical mix at end | B empirical mix at end | switches in actual play, 2nd half |
|---|---|---|---|---|---|---|---|---|
| uniform counts | 14.6 | 2.1 | 0.2 | 0.01 | [14.0, 14.0] | corrected heat reading 100% | rush 100% | 0 |
| random history 1 | 25.3 | 13.2 | 2.3 | 0.12 | [14.0, 14.1] | corrected heat reading 99%, Thompson sampling 1% | rush 100% | 0 |
| random history 2 | 43.8 | 26.0 | 5.2 | 0.29 | [14.0, 14.3] | corrected heat reading 99%, Thompson sampling 1% | rush 100% | 0 |
| random history 3 | 38.3 | 24.1 | 5.1 | 0.29 | [13.9, 14.2] | corrected heat reading 99%, Thompson sampling 1% | rush 99% | 0 |
| random history 4 | 35.7 | 20.9 | 4.1 | 0.23 | [13.9, 14.2] | corrected heat reading 98%, Thompson sampling 2% | rush 99% | 0 |

### with one-round equilibrium

Minimax LP: value -0.0 breakouts per 100. A mixes: one-round equilibrium 100%. B mixes: baseline 100%.

| start | gap after 10 | 100 | 1,000 | final | value bounds at end | A empirical mix at end | B empirical mix at end | switches in actual play, 2nd half |
|---|---|---|---|---|---|---|---|---|
| uniform counts | 15.3 | 2.3 | 0.2 | 0.01 | [0.0, 0.0] | one-round equilibrium 100% | rush 100% | 0 |
| random history 1 | 24.7 | 15.2 | 3.1 | 0.18 | [0.0, 0.2] | one-round equilibrium 100% | rush 100% | 0 |
| random history 2 | 36.4 | 22.8 | 4.8 | 0.27 | [0.0, 0.3] | one-round equilibrium 99% | rush 100% | 0 |
| random history 3 | 48.5 | 30.8 | 6.6 | 0.38 | [0.0, 0.4] | one-round equilibrium 99% | rush 99% | 0 |
| random history 4 | 35.0 | 23.3 | 5.4 | 0.31 | [0.0, 0.3] | one-round equilibrium 99% | rush 100% | 0 |
