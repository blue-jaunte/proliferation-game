# Resilient design: A diversifies its intelligence

Single A: the report's High type (ϕ = 0.7, ζ = 10); B is told A's type (b_belief = known, no Bayes updates). Site engine (js/sim.js), budget 80, baseline B unless noted, seeds 1–100 (100 games per cell).

A = one-round equilibrium. Second source: A solves the equilibrium on w × true stock + (1 − w) × heat estimate (an audit/insider source). Random audits: in a share p of rounds A inspects 3 facilities picked uniformly at random instead; whenever A inspects (audit or not), it records the stock found, and a facility inspected in the last 2 rounds enters A's estimate at that value (the rest of the known total is spread by heat). Quiet sites: facilities 7–10 give off 0.1 or 0 of normal heat. Cells: breakouts / 100 · mean progress · removed · B's stock at 7–10 at game end.

## Single A
| A design | nominal | quiet 0.1 | quiet 0 |
|---|---|---|---|
| Equilibrium on heat (current) | 0 · 669 · 467 · 1% | 6 · 734 · 459 · 7% | 76 · 983 · 364 · 46% |
| + second source w=0.25 | 0 · 607 · 473 · 1% | 1 · 645 · 470 · 6% | 44 · 913 · 413 · 31% |
| + second source w=0.5 | 0 · 557 · 474 · 1% | 0 · 576 · 472 · 6% | 16 · 771 · 457 · 18% |
| + random audits 10% | 2 · 738 · 459 · 2% | 8 · 759 · 451 · 5% | 53 · 921 · 395 · 30% |
| + random audits 25% | 2 · 756 · 453 · 1% | 4 · 779 · 444 · 3% | 26 · 861 · 418 · 15% |

## Two types (Low / High breakouts, seeds 1–100 each), for reference
| A design | nominal | quiet 0.1 | quiet 0 |
|---|---|---|---|
| Equilibrium on heat (current) | 0 / 0 · 658 · 469 · 1% | 6 / 6 · 737 · 460 · 6% | 75 / 75 · 981 · 362 · 46% |
| + second source w=0.25 | 0 / 0 · 602 · 475 · 1% | 0 / 0 · 642 · 471 · 5% | 47 / 47 · 910 · 412 · 31% |
| + second source w=0.5 | 0 / 0 · 555 · 475 · 2% | 0 / 0 · 576 · 473 · 6% | 13 / 13 · 769 · 457 · 19% |
| + random audits 10% | 3 / 3 · 736 · 464 · 1% | 7 / 7 · 756 · 457 · 4% | 57 / 57 · 932 · 393 · 31% |
| + random audits 25% | 6 / 6 · 762 · 455 · 2% | 5 / 5 · 764 · 451 · 3% | 26 / 26 · 864 · 425 · 16% |
