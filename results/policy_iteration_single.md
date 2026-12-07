# Policy iteration, single A

Single A: the report's High type (ϕ = 0.7, ζ = 10); B is told A's type (b_belief = known, no Bayes updates). Site engine (js/sim.js), budget 80, baseline B unless noted, seeds 1–100 (100 games per cell).

5 stages of 4 rounds; start = heat rule in every stage; one stage at a time, last first, until no switch lowers the cost (1000 × breakout + progress + strike cost × strikes).

## Signals only, free strikes

Schedule: one-round equilibrium → always strike → always strike → one-round equilibrium → always inspect

Cost 1416 → 560; breakouts / 100 49 → 0; progress 926 → 560; strikes 5.7 → 12.7.

| Stage | heat rule | corrected heat | one-round equilibrium | always inspect | always strike |
|---|---|---|---|---|---|
| rounds 1–4 | 616 | 587 | **560** | 644 | 587 |
| rounds 5–8 | 702 | 667 | 607 | 774 | **560** |
| rounds 9–12 | 659 | 648 | 592 | 746 | **560** |
| rounds 13–16 | 595 | 596 | **560** | 625 | 561 |
| rounds 17–20 | 615 | 622 | 600 | **560** | 617 |

## Signals only, strikes cost 50

Schedule: corrected heat → corrected heat → one-round equilibrium → corrected heat → always inspect

Cost 1702 → 1070; breakouts / 100 49 → 2; progress 926 → 755; strikes 5.7 → 5.9.

| Stage | heat rule | corrected heat | one-round equilibrium | always inspect | always strike |
|---|---|---|---|---|---|
| rounds 1–4 | 1083 | **1070** | 1071 | 1121 | 1281 |
| rounds 5–8 | 1273 | **1070** | 1102 | 1358 | 1120 |
| rounds 9–12 | 1215 | 1134 | **1070** | 1343 | 1078 |
| rounds 13–16 | 1080 | **1070** | 1075 | 1154 | 1127 |
| rounds 17–20 | 1164 | 1183 | 1156 | **1070** | 1314 |

## Full menu, free strikes

Schedule: anticipate B → anticipate B → anticipate B → anticipate B → anticipate B

Cost 1416 → 398; breakouts / 100 49 → 0; progress 926 → 398; strikes 5.7 → 4.1.

| Stage | heat rule | corrected heat | one-round equilibrium | anticipate B | always inspect | always strike |
|---|---|---|---|---|---|---|
| rounds 1–4 | 516 | 501 | 459 | **398** | 518 | 486 |
| rounds 5–8 | 555 | 516 | 487 | **398** | 578 | 461 |
| rounds 9–12 | 462 | 459 | 423 | **398** | 522 | 405 |
| rounds 13–16 | 454 | 458 | 433 | **398** | 465 | 429 |
| rounds 17–20 | 454 | 457 | 437 | **398** | 399 | 458 |

## Full menu, strikes cost 50

Schedule: anticipate B → anticipate B → anticipate B → anticipate B → always inspect

Cost 1702 → 595; breakouts / 100 49 → 0; progress 926 → 399; strikes 5.7 → 3.9.

| Stage | heat rule | corrected heat | one-round equilibrium | anticipate B | always inspect | always strike |
|---|---|---|---|---|---|---|
| rounds 1–4 | 741 | 724 | 772 | **595** | 652 | 901 |
| rounds 5–8 | 764 | 742 | 806 | **595** | 691 | 905 |
| rounds 9–12 | 653 | 656 | 671 | **595** | 658 | 721 |
| rounds 13–16 | 647 | 649 | 668 | **595** | 622 | 755 |
| rounds 17–20 | 701 | 702 | 734 | 602 | **595** | 854 |

