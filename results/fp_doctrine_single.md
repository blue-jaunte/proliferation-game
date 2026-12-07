# Fictitious play on the doctrine menu, single A (High type, B knows it)

Breakouts per 100 (seeds 1-100). A minimizes, B maximizes.

| A policy | baseline | rush | stealth | cautious | stash_surge |
|---|---|---|---|---|---|
| always inspect | 100 | 0 | 100 | 99 | 0 |
| always strike | 0 | 33 | 0 | 0 | 0 |
| always blockade | 99 | 100 | 96 | 92 | 84 |
| heat rule (single A, High) | 49 | 34 | 42 | 42 | 0 |

Minimax LP: value 24.8 breakouts per 100. A mixes: always inspect 25%, always strike 75%. B mixes: baseline 25%, rush 75%.

| start | gap after 10 | 100 | 1,000 | 20,000 | A empirical mix | B empirical mix |
|---|---|---|---|---|---|---|
| uniform counts | 17.9 | 5.1 | 1.3 | 0.25 | always inspect 25%, always strike 75% | baseline 25%, rush 75% |
| random history 1 | 55.9 | 28.1 | 5.0 | 0.38 | always inspect 25%, always strike 75% | baseline 25%, rush 74% |
| random history 2 | 44.4 | 28.2 | 6.2 | 0.49 | always inspect 24%, always strike 76% | baseline 25%, rush 75% |
| random history 3 | 33.2 | 19.5 | 3.9 | 0.37 | always inspect 25%, always strike 75% | baseline 25%, rush 74% |
| random history 4 | 63.7 | 34.4 | 7.0 | 0.49 | always inspect 24%, always strike 76% | baseline 25%, rush 75% |
