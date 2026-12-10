# Policy iteration, strike cost 100, budget 100

Setting: single A (ϕ = 0.7, no types; B knows A's policy), **B's budget 100 and a strike cost of 100** (in units of B progress) for A. The strike cost enters A's one-round equilibrium LP, rollout's and policy iteration's cost (1000 × breakout + B's final progress + 100 × strikes) and the anticipating A's action value; the heat rule is unchanged. Site engine (js/sim.js), baseline B unless noted, seeds 1–100.

5 stages of 4 rounds; start = heat rule in every stage; one stage at a time, last first, until no switch lowers A's cost (1000 × breakout + progress + 100 × strikes).

## Signals only (heat, corrected, equilibrium, always inspect, always strike)

Schedule: one-round equilibrium → one-round equilibrium → one-round equilibrium → one-round equilibrium → always inspect

Cost 2280 → 1291; breakouts / 100 84 → 31; progress 985 → 937; strikes 4.5 → 0.4.

| Stage | heat rule | corrected heat | one-round equilibrium | always inspect | always strike |
|---|---|---|---|---|---|
| rounds 1–4 | 1716 | 1655 | **1291** | 1681 | 1819 |
| rounds 5–8 | 1764 | 1471 | **1291** | 1829 | 1360 |
| rounds 9–12 | 1660 | 1521 | **1291** | 1706 | 1338 |
| rounds 13–16 | 1583 | 1427 | **1291** | 1693 | 1347 |
| rounds 17–20 | 1452 | 1494 | 1306 | **1291** | 1650 |

## Full menu (adds anticipate B)

Schedule: anticipate B → anticipate B → anticipate B → anticipate B → anticipate B

Cost 2280 → 505; breakouts / 100 84 → 0; progress 985 → 505; strikes 4.5 → 0.0.

| Stage | heat rule | corrected heat | one-round equilibrium | anticipate B | always inspect | always strike |
|---|---|---|---|---|---|---|
| rounds 1–4 | 772 | 723 | 638 | **505** | 659 | 1071 |
| rounds 5–8 | 757 | 765 | 637 | **505** | 672 | 1039 |
| rounds 9–12 | 641 | 642 | 565 | **505** | 609 | 794 |
| rounds 13–16 | 638 | 626 | 541 | **505** | 555 | 849 |
| rounds 17–20 | 674 | 671 | 553 | **505** | 534 | 954 |

