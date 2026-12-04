Training: 4000 games per learner per run, 3 runs; best responses: 2000 games; evaluation on 200 held-out seeds; mean ± sd over runs. Payoff = B progress + 250 on breakout. A is the High type.

| set-up | rule | breakouts / 100 | B payoff | A: inspect / strike / blockade / neighbors (%) | B: baseline / rush / stealth / cautious (%) |
|---|---|---|---|---|---|
| neither learns | - | 47 | 1051 | 57 / 31 / 12 / 0 | 100 / 0 / 0 / 0 |
| only A learns | naive | 1 ± 1 | 623 ± 27 | 22 / 44 / 4 / 30 | 100 / 0 / 0 / 0 |
| only A learns | decentralized | 3 ± 2 | 764 ± 4 | 26 / 26 / 9 / 39 | 100 / 0 / 0 / 0 |
| only B learns | naive | 50 ± 12 | 1056 ± 54 | 56 / 30 / 13 / 0 | 33 / 8 / 19 / 39 |
| only B learns | decentralized | 44 ± 21 | 1026 ± 90 | 55 / 30 / 15 / 0 | 25 / 18 / 27 / 30 |
| both learn | naive | 0 ± 1 | 703 ± 35 | 23 / 37 / 4 / 36 | 9 / 42 / 12 / 37 |
| both learn | decentralized | 1 ± 1 | 705 ± 14 | 33 / 24 / 9 / 34 | 25 / 21 / 27 / 27 |
| B best-responds to learned A | naive | 6 ± 3 | 870 ± 21 | 23 / 37 / 2 / 38 | 29 / 27 / 13 / 31 |
| B best-responds to learned A | decentralized | 35 ± 10 | 982 ± 52 | 30 / 24 / 10 / 36 | 40 / 21 / 12 / 28 |
| A best-responds to learned B | naive | 0 ± 0 | 575 ± 124 | 46 / 25 / 8 / 21 | 5 / 45 / 12 / 39 |
| A best-responds to learned B | decentralized | 2 ± 2 | 704 ± 46 | 36 / 14 / 9 / 40 | 25 / 16 / 27 / 32 |

Learning curve when both learn (B payoff per 250-game block, mean over runs):

| games | naive | decentralized |
|---|---|---|
| 250 | 823 | 733 |
| 1250 | 792 | 702 |
| 2250 | 838 | 708 |
| 3250 | 806 | 698 |
| 4000 | 804 | 699 |
