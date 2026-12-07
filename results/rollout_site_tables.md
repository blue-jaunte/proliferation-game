# Rollout of the heat rule (one step of policy iteration), site engine

Seeds 1–50 for each A type, report defaults. Score of a simulated future = 1000 × breakout + B progress. Breakouts per 100, Low / High.

| Real B | A policy | What A simulates | Breakouts L / H | Mean progress |
|---|---|---|---|---|
| baseline | heat rule (report) | – | 66 / 38 | 938 |
| baseline | rollout | heat estimate, K = 1 | 28 / 10 | 781 |
| baseline | rollout | heat estimate, K = 3 | 20 / 10 | 710 |
| baseline | rollout | true state, K = 3 | 2 / 0 | 580 |
| rush | heat | – | 86 / 28 | 954 |
| baseline | rollout | heat estimate, K = 5 | 20 / 6 | 689 |
| rush | rollout | heat estimate, K = 3 | 28 / 6 | 728 |
| rush | rollout | heat estimate, K = 3, assumes B = baseline | 64 / 50 | 919 |
