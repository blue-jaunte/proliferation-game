# Countering Nuclear Breakout

A networked inspection and interdiction wargame (6.S974 / 2.S988 / 1.S980, Fall 2026).

* **Interactive site:** https://blue-jaunte.github.io/proliferation-game/ (`index.html`, `js/`)
* **Python testbed:** `wargame/`, for batches and the Workshop 2 experiments

## Python testbed

```
python3 -m pip install -r requirements.txt
python3 -m pytest tests                     # checks the Python engine against the site's
python3 -m wargame.batch --seeds 1-100 --types L,H --out runs.csv
```

`wargame/engine.py` is a port of `js/sim.js`. With the same seed, type and parameters it
plays the same game as the site, round by round. `tests/test_engine.py` checks this against
reference runs written by the site's own code (`tools/js_reference.js`, run in Node).

Options for `wargame.batch`:

| Option | Meaning |
|---|---|
| `--seeds 1-100` | seeds to run (each sets the stockpile and A's random draws) |
| `--types L,H` | A's true type(s) |
| `--posture NAME` | Country B's posture, from `wargame/postures.py` |
| `--set zeta=0 budget=58 b_belief=known` | override any parameter in `engine.DEFAULTS` |
| `--out runs.csv` | write one row per game (default: stdout) |

### Country B's postures

Each posture changes B's round LP before it is solved (`wargame/postures.py`):

| Posture | What B does |
|---|---|
| `baseline` | the Workshop 1 report's LP |
| `rush` | maximizes this round's expected progress; ignores leftover stock and heat |
| `stealth` | prices heat three times as high, so it leans on covert research |
| `cautious` | plans as if A's inspections and strikes were twice as likely |
| `stash_surge` | covert research only for the first quarter of the game, then `rush` |

Breakouts per 100 seeds against the report's A (ζ = 10, B̄ = 80, Bayesian B):

| Posture | Low A | High A |
|---|---|---|
| baseline | 66 | 44 |
| rush | 87 | 29 |
| stealth | 55 | 39 |
| cautious | 48 | 43 |
| stash_surge | 17 | 0 |

### Hooks for new policies

`engine.step(game, a_policy, b_posture)` takes:

* `a_policy(ctx)`: returns A's action probabilities. `ctx` holds what A may know: total stock,
  heat, the round, B's belief (public, since B's rule is common knowledge), and the past rounds.
  The default is the report's heat rule. B always *predicts* A with the heat rule, so a
  different A policy is one B did not anticipate.
* `b_posture(game, plan)`: edits B's `RoundPlan` before the LP is solved.
