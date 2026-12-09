// node tools/road_candidates.js '<json list of [u,v] or null>' policy contested seeds -> JSON lines
globalThis.window = globalThis; const hf=require('highs'); globalThis.Module=()=>hf();
require(require('path').join(__dirname, '..', 'js', 'sim.js')); const S=globalThis.BreakoutSim;
(async()=>{
  const roads=JSON.parse(process.argv[2]); const policy=process.argv[3]; const contested=+process.argv[4]; const n=+process.argv[5];
  for (const road of roads) {
    const name = road ? `add_${road[0]}_${road[1]}` : 'current';
    if (road) S.NETWORKS[name] = S.NETWORKS.current.concat([road]);
    let bo=0, prog=0, rem=0, maxshare=0; const t0=Date.now();
    for (let s=1;s<=n;s++){
      const sim=S.createSim(Object.assign({},S.DEFAULTS,{seed:s,a_type:'H',b_belief:'known',a_policy:policy,network:name,contested}),S.randomStockpile(s));
      let st; while((st=await S.stepSim(sim))){ const M=st.m.reduce((a,b)=>a+b,0); if(M>0) maxshare+=Math.max(...st.m)/M/20; }
      if (sim.cum_p>=sim.params.breakout_goal) bo++; prog+=sim.cum_p; rem+=sim.cum_s+sim.cum_d+sim.cum_b;
    }
    console.log(JSON.stringify({road:name,policy,contested,breakouts:100*bo/n,progress:prog/n,removed:rem/n,maxshare:maxshare/n,sec:(Date.now()-t0)/1000}));
  }
})();
