# Look-ahead B

Heat-rule A, baseline B, zeta = 10, budget 80, B updates its belief; 100 seeds per type. Discreet is the report's covert research (speed 0.35, 15% heat, 10% seized). Covert makes no heat, is seized at 5% by default, and has the speed shown.

| Setting | Breakouts Low | Breakouts High | Research open / discreet / covert | Stock at 7-10, end |
|---|---|---|---|---|
| one-round B (report) | 66 | 44 | 72% / 28% / 0% | 5% |
| one-round B, three levels | 71 | 54 | 73% / 25% / 2% | 7% |
| look-ahead B | 9 | 1 | 46% / 54% / 0% | 7% |
| look-ahead B, three levels | 18 | 1 | 40% / 27% / 32% | 7% |
| look-ahead B, three levels, weight 0.5 | 44 | 27 | 55% / 37% / 8% | 7% |
| look-ahead B, three levels, weight 0.25 | 51 | 39 | 69% / 30% / 2% | 4% |
| look-ahead B (strikes only), three levels | 43 | 40 | 68% / 30% / 2% | 3% |
| look-ahead B, three levels, quiet 7-10 (0.25) | 3 | 0 | 33% / 26% / 41% | 12% |

The look-ahead B prices one unit of heat at facility i at about v(t+1) * Theta * m'_i / H', where Theta = d_idle * sum(pi) + sum(a) is A's expected attention and m'_i the stock B plans to have at i next round. It turns to zero-heat covert research, but breaks out less, because the heat rule's inspections are already easy to dodge by moving stock: hiding from them is not worth the slower research. The report's one-round B was already close to the best a B of this kind can do against the heat rule.
