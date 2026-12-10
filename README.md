# Countering Nuclear Breakout

A networked inspection and interdiction wargame (6.S974 / 2.S988 / 1.S980, Fall 2026).

## Wargame code: where it is

The wargame code is mostly in these files:

| File | What it holds |
|---|---|
| **`js/sim.js`** | **The game engine.** Country B's round LP (research, storage, shipping), heat and A's heat estimate, the heat rule, A's one-round minimax equilibrium LP, rollout (`rolloutScores`, `rolloutExplain`), anticipating A, the learning B, and road networks (`NETWORKS`, contested roads). The site and every Node script run this same file. |
| **`wargame/engine.py`** | Python port of `js/sim.js`. It plays the same game round by round (checked by `tests/test_engine.py`). |
| **`wargame/stage_game.py`** | The one-round game: A's minimax LP and B's best response (report Section 2). |
| **`wargame/fictitious_play.py`** | Fictitious play and the exact minimax LP for the doctrine game (report Section 3). |
| `wargame/postures.py` | B's postures: baseline, rush, stealth, cautious, stash then surge. |
| `wargame/batch.py`, `wargame/metrics.py` | Headless batch runner and per-game metrics. |
| `js/app.js`, `index.html`, `css/` | The website's interface only (controls, map, charts, the Deployment / Dev / Policy Rollout views). No game logic. |

### Which script produces each result in the final report

All results use the single A (heat rule with ϕ = 0.7, ζ = 10; B knows A's policy), B's budget 80, seeds 1–100 (road checks also 1–300). Node scripts need `npm install highs@1.8.0`, and the Python ones need `pip install -r requirements.txt`.

| Report section | Script | Output in `results/` |
|---|---|---|
| 2. One-stage analysis: frozen round (seed 1, round 11) | `python3 experiments/one_round_example.py --seed 1 --round 11 --type H --b_belief known --suffix _s1r11` | `one_round_example_s1r11.{md,csv,png}` |
| 2. Exploitability by round, and 3. the doctrine game + fictitious play | `python3 experiments/single_a_reruns.py --seeds 1-100` | `exploitability_single.md`, `fp_doctrine_single.{md,csv}` |
| 3. Fictitious-play figure (shares and duality gap, 5 starting histories) | `python3 experiments/fp_plot_gap.py _single` | `fp_convergence_gap_single.png` |
| 2.–5. Full games: heat rule vs equilibrium, rollout table, road density, learning B | `node tools/batch.js jobs.json 100` (each job sets e.g. `a_policy: "rollout", rollout_k: 3`, or `network: "dense"`, `contested: 1`) | `full_game_single.md`, `rollout_single.md`, `network_single.md`, `learning_b_single.md` |
| 4. Rollout example (seed 5, round 7, K = 10) | `node tools/rollout_example.js 5 7 10`; the figure is the site's Policy Rollout view at those settings | `rollout_example_s5r7_k10.md`; figure `rollout_futures_k10.png` in the report bundle |
| 4. Policy iteration over stage schedules | `node tools/policy_iteration.js --seeds 1-100 --types H --extra '{"b_belief":"known"}' [--strike_cost 50]`, then `python3 tools/pi_data.py` | `pi_*_single.json`, `policy_iteration_single.md`, `js/pi-data.js` |
| 5. Resilient design: every candidate new road for B | `node tools/road_candidates.js '<json list of roads>' heat 0 100` (and contested `1`, policy `stage_eq`) | `road_candidates_single.{md,csv,png}` |

The site (https://blue-jaunte.github.io/proliferation-game/) replays the report's examples: the **Deployment** view shows only the report's policies and its four results, **Policy Rollout** steps through the rollout decision, and **Dev** exposes every option. To run it locally, serve the folder (`python3 -m http.server`) and open `index.html`.

## Other notes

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
