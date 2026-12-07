#!/usr/bin/env node
/*
 * Run the site's own engine (js/sim.js) headlessly and print each round as JSON lines.
 * Used to check that the Python engine (wargame/) reproduces the site.
 *
 *   npm install highs@1.8.0          # once, in this folder or any parent
 *   node tools/js_reference.js --seeds 1-5 --types L,H [--zeta 10] [--budget 80] [--b_belief bayes] [--site_cap 20] [--inland_hardening 0.5] [--remote_heat 0.25] [--remote_access 1] [--a_policy stage_eq] [--deep_covert 1] [--lookahead 1]
 */
'use strict';
const path = require('path');
const highsFactory = require('highs');

const args = process.argv.slice(2);
const opt = {};
for (let i = 0; i < args.length; i += 2) opt[args[i].replace(/^--/, '')] = args[i + 1];
const range = (s) => {
  const [a, b] = s.split('-').map(Number);
  return Array.from({ length: (b ?? a) - a + 1 }, (_, k) => a + k);
};

globalThis.window = globalThis;
globalThis.Module = () => highsFactory();     // the site loads HiGHS from a CDN; Node loads it locally
require(path.join(__dirname, '..', 'js', 'sim.js'));
const S = globalThis.BreakoutSim;

(async () => {
  const seeds = range(opt.seeds || '1-3');
  const types = (opt.types || 'L,H').split(',');
  const extra = {};
  for (const k of ['zeta', 'budget', 'site_cap', 'inland_hardening', 'remote_heat', 'remote_access', 'deep_covert', 'alpha_deep', 'penalty_deep', 'lookahead', 'lookahead_weight', 'lookahead_dodge', 'inland_labs', 'port_value']) if (opt[k] !== undefined) extra[k] = Number(opt[k]);
  if (opt.b_belief) extra.b_belief = opt.b_belief;
  if (opt.a_policy) extra.a_policy = opt.a_policy;
  if (opt.type_model) extra.type_model = opt.type_model;
  if (opt.intel_level) extra.intel_level = opt.intel_level === 'random' ? 'random' : Number(opt.intel_level);
  for (const seed of seeds) {
    for (const a_type of types) {
      const sim = S.createSim(Object.assign({ seed, a_type }, extra), S.randomStockpile(seed));
      let st;
      while ((st = await S.stepSim(sim))) {
        process.stdout.write(JSON.stringify({
          seed, a_type, round: st.round,
          action: st.blockade ? 'blockade' : st.strike ? `strike:${st.strike.id}` :
            'inspect:' + st.inspections.map((x, i) => (x ? i + 1 : 0)).filter(Boolean).join(','),
          q: st.belief.q, q_next: st.belief.q_next,
          n_open: st.n_open, n_covert: st.n_covert, s_idle: st.s_idle,
          progress: st.progress, seized: st.seized, destroyed: st.destroyed,
          cum_progress: st.cum_progress, m_next: sim.curr_m,
        }) + '\n');
      }
    }
  }
})();
