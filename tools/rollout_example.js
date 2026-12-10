// One rollout decision in detail: every candidate action's K simulated futures.
//   node tools/rollout_example.js SEED ROUND K [budget] [strike_cost]
// Report example: node tools/rollout_example.js 5 7 10   (writes JSON to stdout)
// The site's Policy Rollout view draws the same decision (results/rollout_futures_k10.png).
globalThis.window = globalThis; const hf = require('highs'); globalThis.Module = () => hf();
require(require('path').join(__dirname, '..', 'js', 'sim.js')); const S = globalThis.BreakoutSim;
const [seed, round, K, budget, strikeCost] = process.argv.slice(2).map(Number);
const P = Object.assign({}, S.DEFAULTS, { a_type: 'H', b_belief: 'known', seed },
  budget ? { budget } : {}, strikeCost ? { strike_cost: strikeCost } : {});
(async () => {
  const r = await S.rolloutExplain(P, S.randomStockpile(seed), round, K);
  const name = (a) => (a.kind === 'inspect' ? 'inspect F' + a.set.map((i) => i + 1).join('/F')
    : a.kind === 'facility' ? `strike F${a.id}` : 'blockade');
  const rows = r.scores.map((s) => ({
    action: name(s.action), heat_rule_prob: +s.action.prob.toFixed(3),
    breakouts: s.futures.filter((f) => f.breakout).length, futures: s.futures.length,
    mean_cost: Math.round(s.score), paths: s.futures.map((f) => f.path),
  }));
  console.log(JSON.stringify({ seed, round, K, progress: r.progress, history: r.history, candidates: rows,
    chosen: rows.reduce((a, b) => (b.mean_cost < a.mean_cost ? b : a)).action }, null, 1));
})();
