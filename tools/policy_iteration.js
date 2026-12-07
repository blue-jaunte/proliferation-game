#!/usr/bin/env node
/*
 * Policy iteration for Country A's choice of policy at each stage of the game.
 *
 * The game's 20 rounds are split into stages (default 5 stages of 4 rounds). A "schedule" says
 * which A policy to use in each stage, from a menu (heat rule, corrected heat reading, one-round
 * equilibrium, anticipate B, always inspect, always strike). B is the report's baseline LP.
 *
 * Policy evaluation: play the schedule on a fixed set of seeds (Low and High A, common random
 * numbers) and average the cost  1000 x breakout + B's final progress + strike_cost x strikes.
 * Policy improvement: for every stage and every menu policy, evaluate the schedule with that
 * stage switched (Q(stage, policy) with the current schedule elsewhere), then switch every stage
 * to its best policy at once. Stop when the schedule no longer changes.
 *
 *   npm install highs@1.8.0
 *   node tools/policy_iteration.js [--seeds 1-30] [--types L,H] [--extra '{"b_belief":"known"}'] [--strike_cost 0] [--stages 5] [--workers 4] [--out results/pi.json]
 */
'use strict';
const path = require('path');
const { Worker, isMainThread, parentPort, workerData } = require('worker_threads');

const MENU = ['heat', 'corrected', 'stage_eq', 'anticipate', 'doctrine_inspect', 'doctrine_strike'];

if (!isMainThread) {
  globalThis.window = globalThis;
  const hf = require('highs');
  globalThis.Module = () => hf();
  require(path.join(__dirname, '..', 'js', 'sim.js'));
  const S = globalThis.BreakoutSim;
  parentPort.on('message', async ({ id, schedule, seed, type, strikeCost, extra }) => {
    const sim = S.createSim(Object.assign({ seed, a_type: type, a_policy: 'schedule', a_schedule: schedule }, extra), S.randomStockpile(seed));
    let strikes = 0;
    let st;
    while ((st = await S.stepSim(sim))) if (st.strike) strikes++;
    const breakout = sim.cum_p >= sim.params.breakout_goal ? 1 : 0;
    parentPort.postMessage({ id, breakout, progress: sim.cum_p, strikes, cost: 1000 * breakout + sim.cum_p + strikeCost * strikes });
  });
  return;
}

const args = process.argv.slice(2);
const opt = {};
for (let i = 0; i < args.length; i += 2) opt[args[i].replace(/^--/, '')] = args[i + 1];
const [s0, s1] = (opt.seeds || '1-30').split('-').map(Number);
const seeds = Array.from({ length: (s1 ?? s0) - s0 + 1 }, (_, k) => s0 + k);
const strikeCost = Number(opt.strike_cost || 0);
const nStages = Number(opt.stages || 5), rounds = 20, per = rounds / nStages;
const nWorkers = Number(opt.workers || 4);
const extra = opt.extra ? JSON.parse(opt.extra) : {};
const TYPES = (opt.types || 'L,H').split(',');

const workers = Array.from({ length: nWorkers }, () => new Worker(__filename));
let nextId = 0;
const pending = new Map();
const queue = [];
const idle = workers.slice();
workers.forEach((w) => w.on('message', (r) => { const cb = pending.get(r.id); pending.delete(r.id); idle.push(w); pump(); cb(r); }));
function pump() {
  while (idle.length && queue.length) { const w = idle.pop(); const job = queue.shift(); pending.set(job.msg.id, job.cb); w.postMessage(job.msg); }
}
const runGame = (schedule, seed, type) => new Promise((cb) => { queue.push({ msg: { id: nextId++, schedule, seed, type, strikeCost, extra }, cb }); pump(); });

const cache = new Map();
async function evaluate(stagePol) {
  const key = stagePol.join(',');
  if (!cache.has(key)) {
    const schedule = Array.from({ length: rounds }, (_, r) => stagePol[Math.floor(r / per)]);
    cache.set(key, Promise.all(seeds.flatMap((s) => TYPES.map((t) => runGame(schedule, s, t)))).then((games) => {
      const n = games.length, avg = (f) => games.reduce((a, g) => a + f(g), 0) / n;
      return { cost: avg((g) => g.cost), breakouts: 100 * avg((g) => g.breakout), progress: avg((g) => g.progress), strikes: avg((g) => g.strikes) };
    }));
  }
  return cache.get(key);
}

(async () => {
  // Improvement one stage at a time, last stage first (each switch must lower the cost, so the
  // cost falls monotonically and the loop ends). Switching every stage at once can cycle here,
  // because the round alone is not a full description of the game's state.
  let mu = Array(nStages).fill('heat');
  const menu = opt.menu ? opt.menu.split(',') : MENU;
  const iterations = [];
  for (let sweep = 0; sweep < 8; sweep++) {
    let changed = false;
    const sweepRec = { start: mu.slice(), start_value: await evaluate(mu), stages: [] };
    for (let s = nStages - 1; s >= 0; s--) {
      const row = await Promise.all(menu.map((a) => evaluate(mu.map((x, k) => (k === s ? a : x)))));
      let best = menu.indexOf(mu[s]);
      row.forEach((r, a) => { if (r.cost < row[best].cost - 1e-9) best = a; });
      sweepRec.stages.push({ stage: s, schedule: mu.slice(), Q: row, pick: menu[best] });
      if (menu[best] !== mu[s]) { mu = mu.slice(); mu[s] = menu[best]; changed = true; }
    }
    sweepRec.end = mu.slice();
    sweepRec.end_value = await evaluate(mu);
    iterations.push(sweepRec);
    const v = sweepRec.end_value;
    console.error(`sweep ${sweep}: ${mu.join(' | ')}  cost ${v.cost.toFixed(1)}  breakouts ${v.breakouts.toFixed(1)}  progress ${v.progress.toFixed(0)}  strikes ${v.strikes.toFixed(1)}`);
    if (!changed) break;
  }
  const final = await evaluate(mu);
  const out = { menu, stages: nStages, rounds_per_stage: per, seeds: [s0, s1 ?? s0], strike_cost: strikeCost, extra, iterations, final: { schedule: mu, ...final } };
  const json = JSON.stringify(out);
  if (opt.out) require('fs').writeFileSync(opt.out, json);
  else console.log(json);
  workers.forEach((w) => w.terminate());
})();
