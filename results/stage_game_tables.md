B best-response progress per round (mean over states; lower is better for A)

| A policy | round 5 | round 10 | round 15 | round 20 |
|---|---|---|---|---|
| heat_L_zeta10 | 70.6 | 55.3 | 43.3 | 22.7 |
| heat_H_zeta10 | 68.0 | 45.5 | 29.6 | 17.4 |
| heat_L_greedy | 76.8 | 69.7 | 57.9 | 31.4 |
| heat_H_greedy | 69.3 | 47.3 | 34.0 | 23.9 |
| eq_heat_estimate | 69.8 | 49.3 | 29.0 | 10.3 |
| eq_full_info | 64.0 | 43.9 | 26.4 | 9.4 |

states per round (cap slack): {5: 200, 10: 200, 15: 157, 20: 56}

Full 20-round game, baseline B

| A policy | games | breakouts / 100 | mean progress | removed | inspect / strike / blockade rounds |
|---|---|---|---|---|---|
| heat_rule (report) [L] | 100 | 66 | 957 | 278 | 5.1 / 4.5 / 8.0 |
| heat_rule (report) [H] | 100 | 44 | 923 | 380 | 10.8 / 5.7 / 2.3 |
| stage_eq_heat, B unaware | 100 | 0 | 658 | 469 | 8.3 / 11.7 / 0.0 |
| stage_eq_heat, B aware | 100 | 0 | 658 | 459 | 6.9 / 12.9 / 0.2 |
| stage_eq_full_info, B unaware | 100 | 0 | 495 | 471 | 8.1 / 11.7 / 0.3 |
| stage_eq_heat, strike cost 10 | 100 | 0 | 676 | 439 | 10.8 / 7.4 / 1.8 |
| stage_eq_heat, strike cost 25 | 100 | 0 | 744 | 410 | 12.7 / 3.5 / 3.8 |
| stage_eq_heat, strike cost 50 | 100 | 2 | 771 | 407 | 14.2 / 1.7 / 4.1 |
| stage_eq_heat, strike cost 100 | 100 | 5 | 777 | 400 | 14.8 / 0.6 / 4.5 |
