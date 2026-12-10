# Fictitious play on a cost-aware doctrine menu (budget 100, strike cost 100, single A)

Payoff: A's cost per game = 1000 x breakout + B's final progress + 100 x strikes (seeds 1-100). A minimizes, B maximizes.
"Always strike" is replaced by two threshold doctrines: strike the hottest site if any site's heat is over X (40 or 80), otherwise inspect (heat-rule inspection). In heat-rule games the hottest site's heat has median 30, 75th percentile 46, 90th percentile 66, max 110. One-round equilibrium: the stage LP with the strike cost, every round.

## A's cost per game

| A policy | baseline | rush | stealth | cautious | stash_surge |
|---|---|---|---|---|---|
| always inspect | 2,009 | 625 | 2,011 | 2,007 | 552 |
| strike if heat > 40 | 2,357 | 782 | 2,273 | 2,301 | 927 |
| strike if heat > 80 | 2,143 | 625 | 2,138 | 2,128 | 576 |
| always blockade | 2,010 | 2,007 | 2,009 | 2,007 | 1,931 |
| heat rule | 2,281 | 1,859 | 2,269 | 2,308 | 1,212 |
| one-round equilibrium | 1,306 | 1,249 | 1,201 | 1,230 | 870 |

## Breakouts per 100

| A policy | baseline | rush | stealth | cautious | stash_surge |
|---|---|---|---|---|---|
| always inspect | 100 | 0 | 100 | 100 | 0 |
| strike if heat > 40 | 99 | 0 | 91 | 94 | 0 |
| strike if heat > 80 | 100 | 0 | 97 | 100 | 0 |
| always blockade | 100 | 100 | 100 | 100 | 92 |
| heat rule | 84 | 46 | 78 | 82 | 0 |
| one-round equilibrium | 33 | 31 | 21 | 24 | 3 |

## Strikes per game

| A policy | baseline | rush | stealth | cautious | stash_surge |
|---|---|---|---|---|---|
| always inspect | 0.0 | 0.0 | 0.0 | 0.0 | 0.0 |
| strike if heat > 40 | 3.6 | 1.4 | 3.6 | 3.5 | 3.2 |
| strike if heat > 80 | 1.4 | 0.0 | 1.6 | 1.2 | 0.2 |
| always blockade | 0.0 | 0.0 | 0.0 | 0.0 | 0.0 |
| heat rule | 4.5 | 4.5 | 5.0 | 5.0 | 5.2 |
| one-round equilibrium | 0.4 | 0.4 | 0.7 | 0.7 | 0.8 |

## Doctrine menu (without the one-round equilibrium)

Minimax LP on cost: value 2,010 per game. A mixes: always inspect 23%, always blockade 77%. B mixes: baseline 65%, stealth 35%. Breakouts per 100 at that equilibrium: 100.0.

| start | gap after 10 | 100 | 1,000 | 20,000 | A empirical mix | B empirical mix |
|---|---|---|---|---|---|---|
| uniform counts | 240 | 34 | 3.6 | 0.18 | always inspect 10%, always blockade 90% | baseline 56%, stealth 44% |
| random history 1 | 352 | 189 | 33.6 | 1.83 | always inspect 100% | baseline 3%, stealth 97% |
| random history 2 | 850 | 487 | 94.8 | 5.29 | always inspect 99% | baseline 11%, stealth 88% |
| random history 3 | 722 | 443 | 91.1 | 5.13 | always inspect 99% | baseline 13%, stealth 87% |
| random history 4 | 557 | 266 | 46.0 | 2.51 | always inspect 99% | baseline 11%, stealth 88% |

## Full menu (with the one-round equilibrium)

Minimax LP on cost: value 1,306 per game. A mixes: one-round equilibrium 100%. B mixes: baseline 100%. Breakouts per 100 at that equilibrium: 33.0.

| start | gap after 10 | 100 | 1,000 | 20,000 | A empirical mix | B empirical mix |
|---|---|---|---|---|---|---|
| uniform counts | 312 | 47 | 4.9 | 0.25 | one-round equilibrium 100% | baseline 100% |
| random history 1 | 782 | 462 | 90.8 | 5.05 | one-round equilibrium 100% | baseline 99% |
| random history 2 | 828 | 555 | 133.0 | 7.84 | one-round equilibrium 99% | baseline 100% |
| random history 3 | 817 | 555 | 132.7 | 7.79 | one-round equilibrium 99% | baseline 99% |
| random history 4 | 863 | 455 | 79.4 | 4.31 | one-round equilibrium 100% | baseline 100% |
