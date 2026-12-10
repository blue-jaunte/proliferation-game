// node tools/rollout_example.js seed round K  -> JSON: rollout scores for every action (strike-cost settings)
globalThis.window = globalThis; const hf=require('highs'); globalThis.Module=()=>hf();
require(require('path').join(__dirname, '..', 'js', 'sim.js')); const S=globalThis.BreakoutSim;
const [seed, round, K] = process.argv.slice(2).map(Number);
const P = Object.assign({}, S.DEFAULTS, {a_type:'H', b_belief:'known', budget:100, strike_cost:100, seed});
(async()=>{
  const r = await S.rolloutExplain(P, S.randomStockpile(seed), round, K);
  console.log(JSON.stringify({best:r.best, actions:r.actions.map(a=>({kind:a.kind,label:a.label,targets:a.targets,target:a.target,prob:a.prob})), scores:r.scores, m:r.m, m_hat:r.m_hat, progress:r.progress}));
})();
