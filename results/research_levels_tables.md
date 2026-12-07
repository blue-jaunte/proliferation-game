# Three research levels: open, discreet, covert (no heat)

Heat-rule A, baseline B, zeta = 10, budget 80, B updates its belief; 100 seeds per type. Discreet is the report's covert research (speed 0.35, 15% heat, 10% seized). Covert makes no heat, is seized at 5% by default, and has the speed shown.

| Setting | Breakouts Low | Breakouts High | Research open / discreet / covert | Stock at 7-10, end |
|---|---|---|---|---|
| report (two levels) | 66 | 44 | 72% / 28% / 0% | 5% |
| three levels, covert speed 0.15 | 71 | 54 | 73% / 25% / 2% | 7% |
| three levels, covert speed 0.10 | 69 | 52 | 73% / 25% / 2% | 6% |
| three levels, covert speed 0.25 | 71 | 50 | 73% / 25% / 2% | 7% |
| three levels, covert speed 0.30 | 67 | 50 | 73% / 17% / 10% | 6% |
| three levels, covert never seized | 70 | 54 | 73% / 25% / 2% | 7% |
| heat aversion 0.3, two levels | 54 | 33 | 59% / 41% / 0% | 6% |
| heat aversion 0.3, three levels | 55 | 42 | 59% / 39% / 2% | 5% |
| heat aversion 1, two levels | 0 | 0 | 20% / 80% / 0% | 9% |
| heat aversion 1, three levels | 0 | 0 | 26% / 26% / 47% | 16% |

B hardly uses the zero-heat level. Its round LP prices heat only through heat aversion (about 0.1 per unit of heat), which is small next to the progress covert research gives up. The real cost of heat is that it draws A's inspections in later rounds, and the one-round LP does not see that. Covert research takes over only when heat aversion is high, and then B is too slow to break out. Making zero-heat research matter needs a B that looks ahead, for example one that values how heat changes A's targeting next round.
