# Resilient design: B's road network (site engine js/sim.js)

Report defaults, budget 80, baseline B, seeds 1–100 for each A type. Networks share the 10 facilities and 3 ports: sparse = 9 roads (a tree: drops 8–9 and 9–10), current = the report's 11, dense = 20 (adds 1–2, 2–3, 1–6, 2–4 and five roads over the mountain: 5–8, 6–10, 6–8, 5–7, 7–10), complete = all 45 pairs. Contested: a strike also cuts every road at the struck facility for the next round (B knows when it plans).

Cells: breakouts per 100 (Low / High A), mean B progress, units removed per game.

| A policy | Roads | Nominal | Contested |
|---|---|---|---|
| Heat rule (report) | sparse (9) | 69 / 45 · 942 · 406 | 65 / 39 · 932 · 414 |
| Heat rule (report) | current (11) | 66 / 44 · 940 · 407 | 67 / 37 · 934 · 412 |
| Heat rule (report) | dense (20) | 31 / 19 · 867 · 451 | 30 / 25 · 869 · 452 |
| Heat rule (report) | complete (45) | 6 / 3 · 735 · 468 | 10 / 2 · 752 · 465 |
| One-round equilibrium | sparse (9) | 0 / 0 · 663 · 470 | 0 / 0 · 662 · 470 |
| One-round equilibrium | current (11) | 0 / 0 · 658 · 469 | 1 / 1 · 652 · 469 |
| One-round equilibrium | dense (20) | 0 / 0 · 594 · 472 | 0 / 0 · 595 · 472 |
| One-round equilibrium | complete (45) | 0 / 0 · 542 · 471 | 0 / 0 · 538 · 472 |
| Anticipate B (heat estimate) | sparse (9) | 0 / 0 · 368 · 481 | 0 / 0 · 369 · 480 |
| Anticipate B (heat estimate) | current (11) | 0 / 0 · 367 · 481 | 0 / 0 · 367 · 480 |
| Anticipate B (heat estimate) | dense (20) | 0 / 0 · 358 · 482 | 0 / 0 · 354 · 481 |
| Anticipate B (heat estimate) | complete (45) | 0 / 0 · 348 · 482 | 0 / 0 · 348 · 482 |

Heat-rule A against B variants that spread its stock (nominal roads):

| Roads | B variant | Breakouts L / H | Progress | Removed |
|---|---|---|---|---|
| current | baseline | 66 / 44 | 940 | 407 |
| current | inland_hardening 0.5 | 99 / 95 | 1006 | 307 |
| current | b_posture stealth | 55 / 39 | 928 | 422 |
| current | site_cap 20 | 89 / 97 | 1002 | 322 |
| dense | baseline | 31 / 19 | 867 | 451 |
| dense | inland_hardening 0.5 | 71 / 58 | 959 | 396 |
| dense | b_posture stealth | 20 / 13 | 857 | 453 |
| dense | site_cap 20 | 79 / 91 | 997 | 334 |
| complete | baseline | 6 / 3 | 735 | 468 |
| complete | inland_hardening 0.5 | 32 / 23 | 858 | 447 |
| complete | site_cap 20 | 44 / 57 | 958 | 411 |
| complete | b_posture stealth | 2 / 0 | 688 | 465 |

Why more roads hurt B (heat-rule A, 40 games each): with more roads B pools more of its stock at one site (largest share of stock at one facility 0.41 sparse, 0.42 current, 0.43 dense, 0.47 complete), so strikes destroy more (233, 244, 269, 275 units per game) and progress falls (920, 922, 865, 735). A per-facility research cap forces B to spread out and raises breakouts to 89 / 97 on the current roads.
