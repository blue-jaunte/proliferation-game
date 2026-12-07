# Rollout of the heat rule (one step of policy iteration), single A

Single A: the report's High type; B is told A's type. Site engine, seeds 1–100 (100 games per row). Score of a simulated future = 1000 × breakout + B progress.

| Real B | A policy | Breakouts / 100 | Mean progress | Removed |
|---|---|---|---|---|
| baseline | heat | 49 | 926 | 408 |
| baseline | rollout K=1 | 31 | 844 | 433 |
| baseline | rollout K=3 | 27 | 790 | 444 |
| baseline | rollout K=5 | 24 | 769 | 447 |
| baseline | rollout true state K=3 | 4 | 631 | 473 |
| rush | heat | 34 | 915 | 452 |
| rush | rollout K=3, right model | 9 | 702 | 470 |
| rush | rollout K=3, assumes baseline | 47 | 921 | 428 |
