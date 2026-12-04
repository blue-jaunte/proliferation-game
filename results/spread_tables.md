# Spreading B's stock away from the coast

Heat-rule A, baseline B, zeta = 10, B updates its belief; 100 seeds per type. Breakouts are per 100 games. Port share is the share of B's stock at facilities 1-3 after the round (final stock if the game ended earlier), averaged over both types.

| Setting | Budget | Breakouts Low | Breakouts High | Port share r5 | r10 | r20 |
|---|---|---|---|---|---|---|
| neither (report) | 80 | 66 | 44 | 47% | 64% | 81% |
| cap 15 | 80 | 95 | 99 | 45% | 47% | 54% |
| cap 20 | 80 | 89 | 97 | 41% | 52% | 61% |
| cap 30 | 80 | 76 | 86 | 47% | 55% | 69% |
| harden 0.5 | 80 | 99 | 95 | 24% | 38% | 43% |
| harden 0.75 | 80 | 100 | 100 | 15% | 13% | 14% |
| cap 20 + harden 0.5 | 80 | 99 | 100 | 20% | 39% | 33% |
| cap 20, budget 70 | 70 | 68 | 46 | 43% | 53% | 68% |
| harden 0.5, budget 57 | 57 | 69 | 40 | 31% | 39% | 50% |
| cap 20 + harden 0.5, budget 60 | 60 | 75 | 17 | 16% | 41% | 37% |
| cap 20 + harden 0.5, budget 62 | 62 | 84 | 31 | 18% | 41% | 36% |

Why stock piles up at the coast: imports land at the ports every round, and under the heat rule B ships stock out of a hot facility just before the inspection it can predict, so stock pools wherever research is cheapest to feed. Both options spread it out, but spread stock is harder for A to hit, so B breaks out far more often at the same budget. Each option needs a lower research budget to restore the report's balance (about 66/44).
