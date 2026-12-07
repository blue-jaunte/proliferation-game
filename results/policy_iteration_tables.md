# Policy iteration: which A policy in each stage

5 stages of 4 rounds. B is the report's baseline LP. Seeds 1–50, Low and High A (100 games per evaluation, common random numbers). Cost = 1000 × breakout + B's final progress + strike cost × strikes; lower is better for A. Improvement goes one stage at a time, last stage first, until a full sweep changes nothing. Start: heat rule in every stage.

## Signals only, strikes cost 50

Heat rule, corrected reading, one-round equilibrium, always inspect, always strike. Each strike costs A 50 (in units of B progress).

Learned schedule: rounds 1–4: **one-round equilibrium** → rounds 5–8: **one-round equilibrium** → rounds 9–12: **one-round equilibrium** → rounds 13–16: **corrected heat** → rounds 17–20: **always inspect**

Cost 1712 → 1052; breakouts per 100 52 → 0; B progress 938 → 646; strikes per game 5.1 → 8.1. Sweeps: 3.

Q (cost of switching one stage to each policy, the rest as learned):

| Stage | heat rule | corrected heat | one-round equilibrium | always inspect | always strike |
|---|---|---|---|---|---|
| rounds 1–4 | 1082 | 1060 | **1052** | 1056 | 1205 |
| rounds 5–8 | 1136 | 1055 | **1052** | 1171 | 1086 |
| rounds 9–12 | 1095 | 1061 | **1052** | 1217 | 1101 |
| rounds 13–16 | 1073 | **1052** | 1100 | 1125 | 1155 |
| rounds 17–20 | 1206 | 1234 | 1182 | **1052** | 1324 |

## Signals only, free strikes

The same menu with free strikes, as in the report.

Learned schedule: rounds 1–4: **one-round equilibrium** → rounds 5–8: **always strike** → rounds 9–12: **always strike** → rounds 13–16: **one-round equilibrium** → rounds 17–20: **always inspect**

Cost 1458 → 559; breakouts per 100 52 → 0; B progress 938 → 559; strikes per game 5.1 → 12.6. Sweeps: 2.

Q (cost of switching one stage to each policy, the rest as learned):

| Stage | heat rule | corrected heat | one-round equilibrium | always inspect | always strike |
|---|---|---|---|---|---|
| rounds 1–4 | 629 | 616 | **559** | 632 | 598 |
| rounds 5–8 | 714 | 667 | 600 | 758 | **559** |
| rounds 9–12 | 656 | 637 | 580 | 778 | **559** |
| rounds 13–16 | 594 | 599 | **559** | 618 | 562 |
| rounds 17–20 | 628 | 632 | 600 | **559** | 615 |

## Full menu, strikes cost 50

Adds anticipating B’s plan to the menu.

Learned schedule: rounds 1–4: **anticipate B** → rounds 5–8: **anticipate B** → rounds 9–12: **anticipate B** → rounds 13–16: **anticipate B** → rounds 17–20: **always inspect**

Cost 1712 → 509; breakouts per 100 52 → 0; B progress 938 → 369; strikes per game 5.1 → 2.8. Sweeps: 3.

Q (cost of switching one stage to each policy, the rest as learned):

| Stage | heat rule | corrected heat | one-round equilibrium | anticipate B | always inspect | always strike |
|---|---|---|---|---|---|---|
| rounds 1–4 | 643 | 623 | 688 | **509** | 692 | 766 |
| rounds 5–8 | 680 | 652 | 779 | **509** | 670 | 880 |
| rounds 9–12 | 570 | 547 | 629 | **509** | 569 | 698 |
| rounds 13–16 | 577 | 572 | 582 | **509** | 509 | 708 |
| rounds 17–20 | 609 | 610 | 640 | 512 | **509** | 766 |

## Full menu, free strikes

Adds anticipating B’s plan; free strikes.

Learned schedule: rounds 1–4: **anticipate B** → rounds 5–8: **anticipate B** → rounds 9–12: **anticipate B** → rounds 13–16: **anticipate B** → rounds 17–20: **anticipate B**

Cost 1458 → 368; breakouts per 100 52 → 0; B progress 938 → 368; strikes per game 5.1 → 2.9. Sweeps: 2.

Q (cost of switching one stage to each policy, the rest as learned):

| Stage | heat rule | corrected heat | one-round equilibrium | anticipate B | always inspect | always strike |
|---|---|---|---|---|---|---|
| rounds 1–4 | 505 | 484 | 430 | **368** | 530 | 451 |
| rounds 5–8 | 520 | 499 | 472 | **368** | 567 | 452 |
| rounds 9–12 | 437 | 430 | 410 | **368** | 461 | 397 |
| rounds 13–16 | 426 | 429 | 398 | **368** | 397 | 411 |
| rounds 17–20 | 429 | 432 | 406 | **368** | 369 | 426 |
