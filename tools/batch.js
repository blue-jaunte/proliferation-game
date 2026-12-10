// Batch runner for the report's single-A setup (A: heat rule's High type, phi 0.7; B knows A's policy).
//   node tools/batch.js jobs.json N [first_seed]   jobs.json = [{"label": "...", "params": {...}}, ...]
// Each job overrides engine parameters (e.g. a_policy: 'rollout', rollout_k: 3; network: 'dense'; contested: 1).
// Prints one JSON line per job: breakouts per 100, mean progress, stock removed, actions per game.
globalThis.window = globalThis; const hf=require('highs'); globalThis.Module=()=>hf();
require(require('path').join(__dirname, '..', 'js', 'sim.js')); const S=globalThis.BreakoutSim;
const BASE={a_type:'H',b_belief:'known'};
(async()=>{
  const jobs=JSON.parse(require('fs').readFileSync(process.argv[2],'utf8')); const n=+process.argv[3];
  for (const job of jobs){
    if (job.road) S.NETWORKS[job.params.network] = S.NETWORKS.current.concat([job.road]);
    let bo=0,prog=0,rem=0,stk=0,ins=0,blk=0,share=0; const t0=Date.now();
    const s0=+(process.argv[4]||1); for(let s=s0;s<s0+n;s++){
      const sim=S.createSim(Object.assign({},S.DEFAULTS,BASE,{seed:s},job.params),S.randomStockpile(s));
      let st; while((st=await S.stepSim(sim))){ if(st.blockade)blk++; else if(st.strike)stk++; else ins++; const M=st.m.reduce((a,b)=>a+b,0); if(M>0) share+=Math.max(...st.m)/M/20; }
      if(sim.cum_p>=sim.params.breakout_goal)bo++; prog+=sim.cum_p; rem+=sim.cum_s+sim.cum_d+sim.cum_b;
    }
    console.log(JSON.stringify({label:job.label,params:job.params,breakouts:100*bo/n,progress:prog/n,removed:rem/n,strikes:stk/n,inspects:ins/n,blockades:blk/n,maxshare:share/n,sec:(Date.now()-t0)/1000}));
  }
})();
