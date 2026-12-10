# Fictitious play on the doctrine menu, single A (High type, B knows it)

Breakouts per 100 (seeds 1-100). A minimizes, B maximizes.

| A policy | baseline | rush | stealth | cautious | stash_surge |
|---|---|---|---|---|---|
| always inspect | 100 | 0 | 100 | 100 | 0 |
| always strike | 1 | 52 | 0 | 0 | 0 |
| always blockade | 100 | 100 | 100 | 100 | 92 |
| heat rule (single A, High) | 84 | 46 | 78 | 82 | 0 |

Minimax LP: value 34.4 breakouts per 100. A mixes: always inspect 34%, always strike 66%. B mixes: baseline 34%, rush 66%.

| start | gap after 10 | 100 | 1,000 | 20,000 | A empirical mix | B empirical mix |
|---|---|---|---|---|---|---|
| uniform counts | 19.9 | 5.6 | 1.6 | 0.35 | always inspect 34%, always strike 66% | baseline 34%, rush 66% |
| random history 1 | 63.5 | 31.9 | 5.9 | 0.50 | always inspect 33%, always strike 66% | baseline 35%, rush 65% |
| random history 2 | 49.4 | 32.0 | 7.0 | 0.59 | always inspect 33%, always strike 66% | baseline 34%, rush 65% |
| random history 3 | 48.2 | 27.7 | 5.5 | 0.51 | always inspect 33%, always strike 67% | baseline 34%, rush 65% |
| random history 4 | 69.8 | 37.9 | 7.7 | 0.59 | always inspect 34%, always strike 66% | baseline 35%, rush 65% |
