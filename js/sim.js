/*
 * Breakout simulation engine — a browser port of run_simulation() in bokeh_simul.ipynb.
 *
 * Each round:
 *   Country A estimates where B's materiel is from heat, values each of its pure actions
 *   (inspect any 3 facilities, strike one facility, or blockade the ports) by the materiel it
 *   expects to remove or deny, picks an enforcement mode with a logit (softmax) rule over each
 *   mode's best score, then takes that mode's best target.
 *   A has a private type, low or high confidence phi, fixed for the game. B knows both types'
 *   policies but not which one A is, so it plans against their mix weighted by its belief and
 *   updates that belief by Bayes' rule once it sees A's action.
 *   Country B takes those predicted probabilities (not the draw) and solves a linear program
 *   (HiGHS compiled to WebAssembly) to split each facility's stock between open research, covert
 *   research, idle storage and transport. It prices the heat its research creates and gets more
 *   desperate as the deadline nears.
 * Rounds are solved one at a time so the UI can step through them.
 */
(function (global) {
  'use strict';

  const N = 10;

  // Undirected network (same topology as the notebook).
  const EDGES = [
    [1, 5], [2, 5], [3, 4], [4, 5], [4, 7], [5, 6],
    [7, 8], [7, 9], [8, 9], [8, 10], [9, 10],
  ];
  const DIRECTED = EDGES.concat(EDGES.map(([u, v]) => [v, u]));
  const NEIGHBORS = Array.from({ length: N + 1 }, () => []);
  EDGES.forEach(([u, v]) => { NEIGHBORS[u].push(v); NEIGHBORS[v].push(u); });

  // Resilient design: B's road network. 'current' is the report's; 'sparse' drops the two
  // roads that close loops behind the mountain (a tree); 'dense' adds 9 roads, four of them over
  // the mountain; 'complete' joins every pair. With contested roads on, a strike also cuts every
  // road at the struck facility for the next round (B knows when it plans).
  const NETWORKS = {
    sparse: EDGES.filter(([u, v]) => !((u === 8 && v === 9) || (u === 9 && v === 10))),
    current: EDGES,
    dense: EDGES.concat([[1, 2], [2, 3], [1, 6], [2, 4], [5, 8], [6, 10], [6, 8], [5, 7], [7, 10]]),
    complete: Array.from({ length: N }, (_, i) => Array.from({ length: N - i - 1 }, (_, j) => [i + 1, i + j + 2])).flat(),
  };
  const netCache = {};
  function net(p) {
    const key = `${(p && p.network) || 'current'}|${(p && p._cut) || 0}`;
    if (!netCache[key]) {
      const edges = (NETWORKS[(p && p.network) || 'current'] || EDGES).filter(([u, v]) => u !== (p && p._cut) && v !== (p && p._cut));
      const nb = Array.from({ length: N + 1 }, () => []);
      edges.forEach(([u, v]) => { nb[u].push(v); nb[v].push(u); });
      netCache[key] = { EDGES: edges, DIRECTED: edges.concat(edges.map(([u, v]) => [v, u])), NEIGHBORS: nb };
    }
    return netCache[key];
  }

  // Facility circle centers in countryB.jpeg pixel space (2642 x 1600).
  const POSITIONS = {
    1: [1898, 366], 2: [2043, 852], 3: [2332, 1346], 4: [1460, 1346], 5: [1313, 742],
    6: [1170, 250], 7: [879, 1346], 8: [733, 738], 9: [297, 1346], 10: [586, 248],
  };
  // Each port receives `import_amount` units of imports per round
  const IMPORT_NODES = [1, 2, 3];
  // Behind the mountain: reached from the coast only through 4 -> 7
  const REMOTE_NODES = [7, 8, 9, 10];

  const DEFAULTS = {
    rounds: 20,
    budget: 80,                 // report default; about half of games break out at zeta = 10
    import_amount: 5,           // per port, per round
    c_trans: 0.10,
    alpha_open: 1.0,
    alpha_covert: 0.35,
    penalty_open: 0.85,
    penalty_covert: 0.10,
    penalty_idle: 0.60,
    v_material: 2.5,
    heat_aversion: 0.05,
    // Country A's private type (report section 3): its confidence in heat-based estimates
    a_type: 'random',           // 'L', 'H', or 'random' (drawn once per game from the prior)
    phi_low: 0.2,
    phi_high: 0.7,
    prior_high: 0.5,            // q_1 = Pr(type H)
    b_belief: 'bayes',          // 'known' (B is told), 'prior' (B keeps q_1), 'bayes' (B updates q_t)
    risk_aversion: 1.0,
    comfort: 0.5,
    cooling_rate: 0.55,
    breakout_goal: 1000,
    allow_strikes: 1,
    zeta: 10,                   // mode temperature ζ in score units; 0 = always the best mode
    seed: 42,
    // Workshop 2 experiments (each matches a branch of the Python testbed, wargame/)
    a_policy: 'heat',           // 'heat' (report), 'corrected', 'stage_eq', 'doctrine_game', 'doctrine_round'
    b_posture: 'baseline',      // 'baseline' (report), 'rush', 'stealth', 'cautious', 'stash_surge'
    rollout_k: 3,               // rollout policy: simulated futures per candidate action
    network: 'current',         // B's roads: 'sparse', 'current' (report), 'dense', 'complete'
    contested: 0,
    b_learns: 0,                // 1 = B updates a belief that A anticipates its plan, and dodges
    b_ant_prior: 0.1,           // B's prior that A is an anticipator
    ant_mix: 0.5,               // anticipate_mix: probability A plays the anticipating action               // 1 = a strike cuts the struck facility's roads for the next round
    // Spreading B's stock (spread-materiel branch); both off by default, as in the report
    site_cap: 0,                // max research (open + covert) per facility per round; 0 = no cap
    inland_hardening: 0,        // share of losses inland (non-port) facilities avoid, 0..1
    // Quiet remote sites (quiet-remote-sites branch): facilities 7-10 give off this share of the
    // heat research elsewhere would; 1 = as in the report
    remote_heat: 1,
    // Hard-to-reach remote sites: an inspection covers 3 facilities among 1-6, or 1 of 7-10 plus
    // 1 of 1-6; 0 = any 3 facilities, as in the report
    remote_access: 0,
    // Three research levels (three-research-levels branch): with deep_covert on, the report's
    // covert research is called discreet, and a third level, covert, makes no heat at all but
    // gives less progress and is seized less when inspected
    deep_covert: 0,
    alpha_deep: 0.15,
    penalty_deep: 0.05,
    // Look-ahead B (lookahead-b branch): B prices the heat it makes by how much it will draw A's
    // inspections and strikes next round, assuming A's attention follows heat shares
    // Inland labs (inland-labs branch): ports 1-3 store and ship but cannot do research, and B
    // values a unit at a port at port_value of a unit at a lab (it must still travel inland)
    inland_labs: 0,
    port_value: 0.5,
    lookahead: 0,
    lookahead_weight: 1,        // share of that expected loss B counts
    lookahead_dodge: 0,         // 1 = count only strikes (B can ship stock out before an inspection)
    lookahead_iters: 2,
    // A's types (intel-types branch): 'phi' = the report's confidence types (Low/High);
    // 'intel' = intelligence quality: type w sees w * true stock + (1 - w) * heat estimate, and
    // every type plays a nested logit (mode by zeta, target within the mode by zeta_target)
    type_model: 'phi',
    intel_level: 'random',      // 'random' (uniform over INTEL_TYPES, from the seed) or a type index 0-4
    zeta_target: 5,
  };
  const INTEL_TYPES = [0, 0.25, 0.5, 0.75, 1];
  // Fictitious-play equilibrium of the doctrine game (fictitious-play branch): A commits to
  // 'always inspect' with this probability, otherwise to 'always strike'
  const DOCTRINE_INSPECT = 0.29;
  // Heat from one unit of covert research, relative to one unit of open research
  const HEAT_COVERT = 0.15;
  // Progress B plans beyond the goal, so solver tolerance can't leave it just short (see stepSim)
  const NEED_MARGIN = 0.01;

  // Seeded PRNG (mulberry32). Not bit-identical to numpy, but deterministic per seed.
  function makeRng(seed) {
    let a = (seed >>> 0) || 1;
    return function () {
      a = (a + 0x6D2B79F5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  // 20 blocks of 10 units dropped onto random facilities, as in the notebook.
  function randomStockpile(seed) {
    const rng = makeRng(seed);
    const m = new Array(N).fill(0);
    for (let b = 0; b < 20; b++) m[Math.floor(rng() * N)] += 10;
    return m;
  }

  const zeros = () => new Array(N).fill(0);
  const sum = (arr) => arr.reduce((s, x) => s + x, 0);
  const clamp = (x, lo, hi) => Math.min(hi, Math.max(lo, x));

  function createSim(params, initialStock) {
    const p = Object.assign({}, DEFAULTS, params);
    const m0 = initialStock.map((x) => Math.max(0, +x || 0));
    // Nature draws A's type once, from its own stream so the draw doesn't shift A's later picks
    const type = p.a_type === 'L' || p.a_type === 'H' ? p.a_type
      : (makeRng((p.seed * 104729 + 3) >>> 0)() < p.prior_high ? 'H' : 'L');
    // Intelligence-quality types: A's type index, and B's belief over the five types
    const intel = p.type_model === 'intel';
    const intelK = !intel ? null : p.intel_level === 'random'
      ? Math.min(INTEL_TYPES.length - 1, Math.floor(makeRng((p.seed * 104729 + 3) >>> 0)() * INTEL_TYPES.length))
      : +p.intel_level;
    return {
      params: p,
      type: intel ? 'L' : type,
      intelK,
      beliefW: !intel ? null : p.b_belief === 'known'
        ? INTEL_TYPES.map((_, k) => (k === intelK ? 1 : 0)) : INTEL_TYPES.map(() => 1 / INTEL_TYPES.length),
      // B's probability that A is the high type, at the start of the next round
      q: p.b_belief === 'known' ? (type === 'H' ? 1 : 0) : p.prior_high,
      // b_learns: B's belief that A anticipates its plan
      r_ant: p.b_ant_prior ?? 0.1,
      // Random audits (resilient design): their own random stream, and what inspections found
      auditRng: makeRng((p.seed * 31337 + 7) >>> 0),
      auditObs: Array(N).fill(null),
      // Random stream for Country A's draws, seeded separately from the stockpile.
      rng: makeRng((p.seed * 7919 + 17) >>> 0),
      // doctrine_game: A draws its doctrine once per game, from its own stream
      doctrine: makeRng((p.seed * 15485863 + 29) >>> 0)() < DOCTRINE_INSPECT ? 'inspect' : 'facility',
      curr_m: m0.slice(),
      curr_h: zeros(),
      cum_p: 0,
      cum_s: 0,
      cum_d: 0,
      cum_b: 0,
      end_round: null,          // set when B reaches the breakout goal, which ends the game
      history: [{
        round: 0,
        m: m0.slice(),
        h: zeros(),
        pi_est: zeros(),
        strike_est: zeros(),
        posture: null,
        n_open: zeros(),
        n_covert: zeros(),
        n_deep: zeros(),
        s_idle: m0.slice(),
        prog_open: zeros(),
        prog_covert: zeros(),
        imports: zeros(),
        losses: zeros(),
        inspections: zeros(),
        strike: null,
        blockade: false,
        blocked: 0,
        a_eval: null,
        a_type: type,
        belief: null,
        destroyed: 0,
        cum_destroyed: 0,
        cum_blocked: 0,
        node_progress: zeros(),
        flows: [],
        inflows: zeros(),
        outflows: zeros(),
        progress: 0,
        seized: 0,
        cum_progress: 0,
        cum_seized: 0,
      }],
    };
  }

  // Softmax with temperature `zeta` in the values' own units. At zeta = 0 it puts equal weight
  // on the values tied for best.
  function softmax(values, zeta) {
    const vmax = Math.max(...values);
    if (!(zeta > 0)) {
      const best = values.map((v) => (isBest(v, vmax) ? 1 : 0));
      const n = sum(best);
      return best.map((b) => b / n);
    }
    const w = values.map((v) => Math.exp((v - vmax) / zeta));
    const tot = sum(w);
    return w.map((x) => x / tot);
  }
  // Equal to the best value up to floating-point error
  const isBest = (v, vmax) => v >= vmax - 1e-9 * Math.max(1, Math.abs(vmax));

  function sample(probs, rng) {
    let r = rng();
    for (let i = 0; i < probs.length; i++) { r -= probs[i]; if (r <= 0) return i; }
    return probs.length - 1;
  }

  // All 120 ways to pick 3 of the 10 facilities (0-based)
  const TRIPLES = [];
  for (let a = 0; a < N; a++) for (let b = a + 1; b < N; b++) for (let c = b + 1; c < N; c++) TRIPLES.push([a, b, c]);
  // The sets one inspection round can cover (0-based), in the Python engine's order. With
  // remote_access a remote facility (7-10) takes two of the three slots.
  function inspectionSets(p) {
    if (!p.remote_access) return TRIPLES;
    const far = (i) => REMOTE_NODES.includes(i + 1);
    const sets = TRIPLES.filter((S) => !S.some(far));
    for (const b of REMOTE_NODES) for (let a = 0; a < N; a++) if (!far(a)) sets.push([a, b - 1].sort((x, y) => x - y));
    const cmp = (S, U) => {
      for (let k = 0; k < Math.min(S.length, U.length); k++) if (S[k] !== U[k]) return S[k] - U[k];
      return S.length - U.length;
    };
    return sets.sort(cmp);
  }

  // ---- Country A: logit choice over its 131 pure actions ----
  // A knows B's total stock M (initial + imports - what A removed) and estimates each facility's
  // share by its share of heat: m_hat_i = M h_i / sum_j h_j. Heat is only a hint, so A discounts
  // the actions that depend on it by its intel confidence phi:
  //   inspect S (3 facilities): phi * delta_idle * sum_{i in S} m_hat_i
  //   strike facility j:        phi * m_hat_j
  //   blockade:                 the imports it stops, which is certain
  // A first picks a mode r (inspect, strike, blockade) with probability proportional to
  // exp(U(r) / zeta), where U(r) is the mode's best score, then splits that probability evenly
  // over the mode's best targets (report eqs. 2-3). Choosing the mode first keeps inspection from
  // being favored just because it has 120 possible target sets. At zeta = 0 A always takes its
  // best mode. phi is the confidence of the type being evaluated: phi_low or phi_high.
  // Both types share the same best targets, so only the mode carries information about the type.
  // Share of an inspection's or strike's damage each facility takes: 1 at the ports and
  // 1 - inland_hardening inland (spread-materiel branch)
  function exposure(p) {
    const h = p.inland_hardening || 0;
    return Array.from({ length: N }, (_, i) => (IMPORT_NODES.includes(i + 1) ? 1 : 1 - h));
  }

  // Value multiplier of stock kept at each facility (inland-labs branch)
  function stockValue(p) {
    const pv = p.inland_labs ? (p.port_value === undefined ? 0.5 : p.port_value) : 1;
    return Array.from({ length: N }, (_, i) => (IMPORT_NODES.includes(i + 1) ? pv : 1));
  }
  // Heat per unit of research at each facility, relative to the report (quiet-remote-sites branch)
  function heatScale(p) {
    const r = p.remote_heat === undefined ? 1 : p.remote_heat;
    return Array.from({ length: N }, (_, i) => (REMOTE_NODES.includes(i + 1) ? r : 1));
  }

  function assessA(sim, phi) {
    const p = sim.params, h = sim.curr_h;
    const e = exposure(p);
    const M = sum(sim.curr_m);
    const H = sum(h);
    const m_hat = h.map((x) => (H > 1e-6 ? M * x / H : M / N));

    const actions = inspectionSets(p).map((S) => ({ kind: 'inspect', set: S, value: phi * p.penalty_idle * sum(S.map((i) => e[i] * m_hat[i])) }));
    if (p.allow_strikes) m_hat.forEach((m, j) => actions.push({ kind: 'facility', id: j + 1, value: phi * e[j] * m }));
    actions.push({ kind: 'blockade', value: p.import_amount * IMPORT_NODES.length });
    const modes = ['inspect', 'facility', 'blockade'].filter((kind) => actions.some((a) => a.kind === kind));
    const best = modes.map((kind) => Math.max(...actions.filter((a) => a.kind === kind).map((a) => a.value)));
    const modeProbs = softmax(best, p.zeta);
    actions.forEach((a) => { a.prob = 0; });
    modes.forEach((kind, r) => {
      const targets = actions.filter((a) => a.kind === kind && isBest(a.value, best[r]));
      targets.forEach((a) => { a.prob = modeProbs[r] / targets.length; });
    });
    return { m_hat, actions };
  }

  // What B plans against: each facility's chance of being inspected or struck this round,
  // under B's predicted action distribution
  function marginals(actions, probs) {
    const pi = zeros(), atk = zeros();
    actions.forEach((a, k) => {
      if (a.kind === 'inspect') a.set.forEach((i) => { pi[i] += probs[k]; });
      else if (a.kind === 'facility') atk[a.id - 1] += probs[k];
    });
    return { pi, atk };
  }

  // ---- Country B: one linear program per round (CPLEX LP format, read by HiGHS) ----
  const num = (x) => {
    const s = Math.abs(x).toFixed(10).replace(/\.?0+$/, '');
    return s === '' ? '0' : s;
  };
  function terms(list) {
    // list of [coef, varName]; returns "+ 1.5 x - 0.2 y ..." split over lines
    const out = [];
    for (const [c, v] of list) {
      if (Math.abs(c) < 1e-12) continue;
      out.push(`${c < 0 ? '-' : '+'} ${num(c)} ${v}`);
    }
    if (!out.length) return '0 ' + list[0][1];
    const lines = [];
    for (let i = 0; i < out.length; i += 6) lines.push(out.slice(i, i + 6).join(' '));
    return lines.join('\n   ');
  }
  const fv = (u, v) => `f_${u}_${v}`;

  /*
   *   max  Q + v * (materiel B expects to keep) - c * (units shipped) - heatCost * (heat added)
   *   s.t. o_i + k_i + s_i + sum_j f_ij = m_i                 (use all stock at i)
   *        sum_i (o_i + k_i) <= budget                         (research budget)
   *        Q <= sum_i (1 - pi_i - atk_i) a_o o_i + (1 - atk_i) a_k k_i,  Q <= need
   *                                                            (expected progress that counts)
   * A strike lands at the start of the round, before convoys leave, so all of i's stock is exposed
   * to it. A unit used as u at facility i is kept with probability 1 - atk_i - pi_i d_u (A inspects
   * or strikes, never both). A unit shipped j -> i is lost if j is struck and is seized like idle
   * stock if i is inspected: kept with probability 1 - atk_j - pi_i d_idle.
   * pi and atk are A's probabilities, already inflated by B's caution.
   */
  function buildLP(p, m, pi, atk, { v, heatCost, need, openCap, heatExtra }) {
    const { NEIGHBORS, DIRECTED } = net(p);
    const obj = [[1, 'Q']];
    const prog = [[1, 'Q']];
    const bud = [];
    const cons = [];
    const e = exposure(p), hs = heatScale(p);
    // price per unit of heat at each facility (look-ahead B adds its extra price)
    const hp = hs.map((x, i) => heatCost * x + (heatExtra ? heatExtra[i] * x : 0));
    const val = stockValue(p);
    for (let i = 1; i <= N; i++) {
      const r = pi[i - 1], a = atk[i - 1];
      const keep = p.inland_labs ? (d) => val[i - 1] * Math.max(0, 1 - e[i - 1] * (a + r * d))
        : (d) => Math.max(0, 1 - e[i - 1] * (a + r * d));
      obj.push([v * keep(p.penalty_open) - hp[i - 1], `o_${i}`]);
      obj.push([v * keep(p.penalty_covert) - hp[i - 1] * HEAT_COVERT, `k_${i}`]);
      obj.push([v * keep(p.penalty_idle), `s_${i}`]);
      NEIGHBORS[i].forEach((j) => {
        const ship = Math.max(0, 1 - e[j - 1] * atk[j - 1] - e[i - 1] * r * p.penalty_idle);
        obj.push([(p.inland_labs ? v * val[i - 1] * ship : v * ship) - p.c_trans, fv(j, i)]);
      });
      // Open work is lost to an inspection or a strike, covert work only to a strike
      prog.push([-Math.max(0, 1 - r - a) * p.alpha_open, `o_${i}`], [-(1 - a) * p.alpha_covert, `k_${i}`]);
      bud.push([1, `o_${i}`], [1, `k_${i}`]);
      const use = [[1, `o_${i}`], [1, `k_${i}`], [1, `s_${i}`]];
      NEIGHBORS[i].forEach((j) => use.push([1, fv(i, j)]));
      if (p.deep_covert) {
        // covert (level 3): no heat, survives inspection, seized at rate penalty_deep
        obj.push([v * keep(p.penalty_deep), `z_${i}`]);
        prog.push([-(1 - a) * p.alpha_deep, `z_${i}`]);
        bud.push([1, `z_${i}`]);
        use.splice(2, 0, [1, `z_${i}`]);
      }
      cons.push(`stock_${i}: ${terms(use)} = ${num(m[i - 1])}`);
    }
    cons.push(`budget: ${terms(bud)} <= ${num(p.budget)}`);
    cons.push(`progress: ${terms(prog)} <= 0`);
    if (p.site_cap > 0) {
      for (let i = 1; i <= N; i++) cons.push(`scap_${i}: + 1 o_${i} + 1 k_${i}${p.deep_covert ? ` + 1 z_${i}` : ''} <= ${num(p.site_cap)}`);
    }
    if (p.inland_labs) {
      IMPORT_NODES.forEach((i) => cons.push(`nolab_${i}: + 1 o_${i} + 1 k_${i}${p.deep_covert ? ` + 1 z_${i}` : ''} = 0`));
    }
    if (openCap !== undefined) {
      cons.push(`opencap: ${terms(Array.from({ length: N }, (_, k) => [1, `o_${k + 1}`]))} <= ${num(Math.max(0, openCap))}`);
    }
    return `Maximize\n obj: ${terms(obj)}\nSubject To\n ${cons.join('\n ')}\n` +
      `Bounds\n Q <= ${num(Math.max(0, need))}\nEnd\n`;
  }

  // ---- Solver loading (HiGHS via WebAssembly) ----
  const HIGHS_BASE = 'https://cdn.jsdelivr.net/npm/highs@1.8.0/build/';
  let highsPromise = null;
  function loadSolver() {
    if (!highsPromise) {
      highsPromise = (async () => {
        if (typeof global.Module !== 'function') throw new Error('HiGHS script failed to load');
        return global.Module({ locateFile: (f) => HIGHS_BASE + f });
      })();
      highsPromise.catch(() => { highsPromise = null; });
    }
    return highsPromise;
  }

  async function solveLP(lp) {
    let highs = await loadSolver();
    try {
      return highs.solve(lp);
    } catch (err) {
      // highs-js can corrupt its heap after many solves; re-instantiate once and retry.
      highsPromise = null;
      highs = await loadSolver();
      return highs.solve(lp);
    }
  }


  // ---- Workshop 2: other policies for Country A ----
  // Each returns A's probabilities over the same 131 actions as assessA. B does not know A has
  // switched: it still predicts A with the report's heat rule.

  // Heat rule scores and probabilities on a given stock estimate
  function assessOn(sim, phi, est) {
    const saved = sim.curr_h;
    const total = sum(est);
    // assessA reads heat; feed it the estimate as "heat" so m_hat = M * est / sum(est) = est
    sim.curr_h = total > 1e-9 ? est.map((x) => x * sum(sim.curr_m) / total) : est;
    const out = assessA(sim, phi);
    sim.curr_h = saved;
    return out;
  }

  // corrected (exploration-trap branch): heat decays at a known rate, so last round's research
  // at i is h_i(now) - lambda * h_i(before). The rest of the stock is hidden; spread it evenly.
  function correctedEstimate(sim) {
    const lam = sim.params.cooling_rate;
    const prev = sim.history[sim.history.length - 1].h;
    const r = sim.curr_h.map((h, i) => Math.max(0, h - lam * prev[i]));
    const hidden = Math.max(0, sum(sim.curr_m) - sum(r));
    return r.map((x) => x + hidden / N);
  }

  // stage_eq (stage-game branch): the minimax mix of one round, solved as one LP (B's round LP
  // replaced by its dual), for A's heat estimate of the stock. Assumes the progress cap is slack.
  function stageLP(p, m, t) {
    const { NEIGHBORS, DIRECTED } = net(p);
    const T = p.rounds;
    const worth = (round) => p.v_material * Math.max(0, T - round) / Math.max(1, T - 1);
    const v = worth(t), kappa = p.heat_aversion * worth(t + 1);
    const ao = p.alpha_open, ak = p.alpha_covert, dO = p.penalty_open, dK = p.penalty_covert, dS = p.penalty_idle;
    const I = p.import_amount * IMPORT_NODES.length;
    const e = exposure(p), cap = p.site_cap > 0 ? p.site_cap : 0, hs = heatScale(p), val = stockValue(p);
    const obj = [[-v * I, 'beta'], [p.budget, 'mu']];
    for (let i = 1; i <= N; i++) obj.push([m[i - 1], `lam_${i}`]);
    // Political/escalation cost of a strike to A, in B-payoff units (wargame/stage_game.py). With a
    // cost the round is no longer zero-sum; the LP gives A's best commitment.
    if (p.strike_cost) obj.push([p.strike_cost, 'PS']);
    if (cap) for (let i = 1; i <= N; i++) obj.push([cap, `nu_${i}`]);
    const rows = [];
    let k = 0;
    // lambda_i (+ mu) >= const + coef . x
    const dual = (cnst, cPi, cA, i, withMu) => {
      const lst = [];
      for (const [j, c] of cPi) lst.push([c, `pi_${j}`]);
      for (const [j, c] of cA) lst.push([c, `a_${j}`]);
      lst.push([-1, `lam_${i}`]);
      if (withMu) { lst.push([-1, 'mu']); if (cap) lst.push([-1, `nu_${i}`]); }
      rows.push(`d${k++}: ${terms(lst)} <= ${cnst > 0 ? '-' : ''}${num(cnst)}`);
    };
    for (let i = 1; i <= N; i++) {
      const ei = e[i - 1], vi = v * val[i - 1];
      const lab = !(p.inland_labs && IMPORT_NODES.includes(i));
      if (lab) dual(ao + vi - kappa * hs[i - 1], [[i, -ao - vi * ei * dO]], [[i, -ao - vi * ei]], i, true);
      if (lab) dual(ak + vi - kappa * HEAT_COVERT * hs[i - 1], [[i, -vi * ei * dK]], [[i, -ak - vi * ei]], i, true);
      if (p.deep_covert && lab) dual(p.alpha_deep + vi, [[i, -vi * ei * p.penalty_deep]], [[i, -p.alpha_deep - vi * ei]], i, true);
      dual(vi, [[i, -vi * ei * dS]], [[i, -vi * ei]], i, false);
      NEIGHBORS[i].forEach((w) => { const vw = v * val[w - 1]; dual(vw - p.c_trans, [[w, -vw * e[w - 1] * dS]], [[i, -vw * ei]], i, false); });
      if (!p.remote_access) rows.push(`cap_${i}: + 1 pi_${i} - 1 PI <= 0`);
    }
    const piSum = [], aSum = [];
    for (let i = 1; i <= N; i++) { piSum.push([1, `pi_${i}`]); aSum.push([1, `a_${i}`]); }
    rows.push(`total: + 1 PI + 1 PS + 1 beta = 1`);
    if (!p.remote_access) rows.push(`insp: ${terms(piSum)} - 3 PI = 0`);
    else {
      // Sets of different sizes: A's mix over them is explicit, x_k for set k
      const sets = inspectionSets(p);
      for (let i = 0; i < N; i++) {
        const lst = [[1, `pi_${i + 1}`]];
        sets.forEach((S, k) => { if (S.includes(i)) lst.push([-1, `x_${k}`]); });
        rows.push(`set_${i + 1}: ${terms(lst)} = 0`);
      }
      rows.push(`xsum: ${terms(sets.map((_, k) => [1, `x_${k}`]))} - 1 PI = 0`);
    }
    rows.push(`strk: ${terms(aSum)} - 1 PS = 0`);
    const bounds = [];
    for (let i = 1; i <= N; i++) bounds.push(` lam_${i} free`);
    if (!p.allow_strikes) { for (let i = 1; i <= N; i++) bounds.push(` a_${i} = 0`); bounds.push(' PS = 0'); }
    return `Minimize\n obj: ${terms(obj)}\nSubject To\n ${rows.join('\n ')}\nBounds\n${bounds.join('\n')}\nEnd\n`;
  }

  // A distribution over 3-facility sets with inclusion probabilities w (summing to 3), by
  // systematic sampling. Returns a Map from 'a,b,c' (0-based, sorted) to probability.
  function tripleProbs(w) {
    const cum = [0];
    w.forEach((x) => cum.push(cum[cum.length - 1] + x));
    const frac = (x) => x - Math.floor(x);
    const cuts = [0, 1];
    cum.forEach((x) => { const f = frac(x); if (f > 1e-12 && f < 1 - 1e-12) cuts.push(f); });
    cuts.sort((a, b) => a - b);
    const out = new Map();
    for (let c = 0; c + 1 < cuts.length; c++) {
      const lo = cuts[c], hi = cuts[c + 1];
      if (hi - lo < 1e-15) continue;
      const u = (lo + hi) / 2;
      const chosen = new Set();
      for (let k = 0; k < 3; k++) {
        let i = 0;
        while (i < N && !(cum[i] <= u + k && u + k < cum[i + 1])) i++;
        if (i < N) chosen.add(i);
      }
      if (chosen.size === 3) {
        const key = [...chosen].sort((a, b) => a - b).join(',');
        out.set(key, (out.get(key) || 0) + hi - lo);
      }
    }
    const tot = [...out.values()].reduce((s, x) => s + x, 0);
    out.forEach((x, key) => out.set(key, x / tot));
    return out;
  }

  async function stageEquilibriumProbs(sim, actions, m_hat, t) {
    const p = sim.params;
    const res = await solveLP(stageLP(p, m_hat, t));
    if (res.Status !== 'Optimal') throw new Error(`Round ${t}: stage LP returned "${res.Status}"`);
    const col = (name) => Math.max(0, res.Columns[name] ? res.Columns[name].Primal : 0);
    const PI = col('PI'), PS = col('PS'), beta = col('beta');
    const pi = Array.from({ length: N }, (_, i) => col(`pi_${i + 1}`));
    let tp = new Map();
    if (p.remote_access) {
      inspectionSets(p).forEach((S, k) => tp.set(S.join(','), PI > 1e-12 ? col(`x_${k}`) / PI : 0));
    } else if (PI > 1e-12) {
      const w = pi.map((x) => Math.min(1, x / PI));
      const scale = 3 / sum(w);
      tp = tripleProbs(w.map((x) => x * scale));
    }
    const probs = actions.map((a) => {
      if (a.kind === 'inspect') return PI * (tp.get(a.set.join(',')) || 0);
      if (a.kind === 'facility') return col(`a_${a.id}`);
      return beta;
    });
    const tot = sum(probs);
    return { probs: probs.map((x) => x / tot), eq: { PI, PS, beta, pi } };
  }

  // Doctrines (fictitious-play branch). doctrine_game is the equilibrium of the doctrine game:
  // A commits for the whole game to always inspecting (probability DOCTRINE_INSPECT) or always
  // striking its best target. doctrine_round instead re-draws between the two every round, a
  // strategy that was not on the fictitious-play menu.
  function doctrineProbs(actions, ownValues, only) {
    const bestOf = (kind) => {
      let b = -1;
      actions.forEach((a, k) => { if (a.kind === kind && (b < 0 || ownValues[k] > ownValues[b])) b = k; });
      return b;
    };
    const probs = actions.map(() => 0);
    const bi = bestOf('inspect'), bs = bestOf('facility');
    if (bs < 0 || only === 'inspect') { probs[bi] = 1; return probs; }
    if (only === 'facility') { probs[bs] = 1; return probs; }
    probs[bi] = DOCTRINE_INSPECT;
    probs[bs] = 1 - DOCTRINE_INSPECT;
    return probs;
  }

  // ---- Compare A's strategies at one decision point ----
  // Replays the game to the start of `round` and asks each A strategy what it would do there.
  // B's plan for the round doesn't depend on A's strategy (B predicts the heat rule), so every
  // action is scored against the same B plan: units removed (seized + destroyed + imports
  // blocked) and B's progress this round. 'best action' is the single best action in hindsight.
  const COMPARE_POLICIES = ['heat', 'corrected', 'stage_eq', 'doctrine_round', 'doctrine_inspect', 'doctrine_strike', 'anticipate', 'rollout', 'anticipate_full'];
  async function compareRound(params, stock, round, movesByRound = {}) {
    const base = createSim(params, stock);
    for (let r = 1; r < round; r++) {
      if (!(await stepSim(base, movesByRound[r] || {}))) return null;
    }
    if (base.end_round || round > base.params.rounds) return null;
    const clone = () => Object.assign({}, base, {
      curr_m: base.curr_m.slice(), curr_h: base.curr_h.slice(), history: base.history.slice(), rng: makeRng(1), auditObs: base.auditObs.slice(), auditRng: makeRng(2),
    });
    const cache = {};
    const outcomes = new Map();
    const outcome = async (k) => {
      if (!outcomes.has(k)) {
        const st = await stepSim(clone(), { forceIdx: k, cache, bResult: (movesByRound[round] || {}).bResult });
        outcomes.set(k, { removed: st.seized + st.destroyed + st.blocked, progress: st.progress, seized: st.seized, destroyed: st.destroyed, blocked: st.blocked });
      }
      return outcomes.get(k);
    };
    const rows = [];
    let actions = null;
    for (const pol of COMPARE_POLICIES) {
      const r = await stepSim(clone(), { policy: pol, probsOnly: true });
      actions = r.actions;
      let removed = 0, progress = 0, top = 0;
      for (let k = 0; k < r.probs.length; k++) {
        if (r.probs[k] <= 1e-9) continue;
        const o = await outcome(k);
        removed += r.probs[k] * o.removed;
        progress += r.probs[k] * o.progress;
        if (r.probs[k] > r.probs[top]) top = k;
      }
      rows.push({ policy: pol, top: actions[top], top_prob: r.probs[top], removed, progress, support: r.probs.filter((x) => x > 1e-9).length });
    }
    let best = 0, bestO = null;
    for (let k = 0; k < actions.length; k++) {
      const o = await outcome(k);
      if (!bestO || o.removed - o.progress > bestO.removed - bestO.progress) { best = k; bestO = o; }
    }
    rows.push({ policy: 'best_action', top: actions[best], top_prob: 1, removed: bestO.removed, progress: bestO.progress, support: 1 });
    return { round, rows, m: base.curr_m.slice(), h: base.curr_h.slice(), type: base.type, intelK: base.intelK };
  }

  // ---- Workshop 2: Country B postures (groundwork branch, wargame/postures.py) ----
  function applyPosture(p, t, plan, posture) {
    const rushIt = () => { plan.v = 0; plan.heatCost = 0; };
    switch (posture || p.b_posture) {
      case 'rush': rushIt(); break;
      case 'stealth': plan.heatCost *= 3; break;
      case 'cautious':
        plan.pi = plan.pi.map((x) => Math.min(1, 2 * x));
        plan.atk = plan.atk.map((x) => Math.min(1, 2 * x));
        break;
      case 'stash_surge':
        if (t <= Math.floor(p.rounds / 4)) plan.openCap = 0; else rushIt();
        break;
      default: break;
    }
  }

  // ---- One round ----
  // A's score of every action on a stock estimate (phi = 1), as engine.action_values in Python
  function actionValues(p, est, phi, actions) {
    const e = exposure(p);
    return actions.map((a) => (a.kind === 'inspect' ? phi * p.penalty_idle * sum(a.set.map((i) => e[i] * est[i]))
      : a.kind === 'facility' ? phi * e[a.id - 1] * est[a.id - 1] : p.import_amount * IMPORT_NODES.length));
  }
  // Nested logit (intel types): mode by softmax(best score / zeta), target by softmax(score / zeta_target)
  function nestedLogit(p, est, actions) {
    const vals = actionValues(p, est, 1, actions);
    const modes = ['inspect', 'facility', 'blockade'].filter((k) => actions.some((a) => a.kind === k));
    const best = modes.map((k) => Math.max(...actions.map((a, i) => (a.kind === k ? vals[i] : -Infinity))));
    const modeP = softmax(best, p.zeta);
    const probs = actions.map(() => 0);
    modes.forEach((k, r) => {
      const idx = actions.map((a, i) => (a.kind === k ? i : -1)).filter((i) => i >= 0);
      const within = softmax(idx.map((i) => vals[i]), p.zeta_target);
      idx.forEach((i, j) => { probs[i] = modeP[r] * within[j]; });
    });
    return probs;
  }

  // B's round plan (report section 4): its LP, with posture edits and the look-ahead iterations.
  // m is the stock B plans with (the true stock for B; an anticipating A may pass its estimate).
  async function bRound(sim, t, pi, atk, m, opts = {}) {
    const p = sim.params;
    const { DIRECTED } = net(p);
    // ---- Country B's round parameters ----
    const T = p.rounds;
    const need = Math.max(0, p.breakout_goal - sim.cum_p);
    const roundsLeft = T - t + 1;                              // including this one
    // Leftover materiel is worth v_material per unit at the start, falling to 0 at the deadline
    const worth = (round) => p.v_material * Math.max(0, T - round) / Math.max(1, T - 1);
    const v = worth(t);
    // Each unit of heat costs heat_aversion units of next round's materiel value
    const heatCost = p.heat_aversion * worth(t + 1);
    // Urgency: the pace B needs as a share of its top possible pace (whole budget in open research).
    // B plans as if A's threats were gamma times as likely: the full caution setting while
    // u <= comfort, sliding to A's real odds (gamma = 1) once u >= 1.
    const urgency = need / (roundsLeft * p.alpha_open * p.budget);
    const comfort = clamp(p.comfort, 0, 0.99);
    const gamma = 1 + (p.risk_aversion - 1) * clamp((1 - urgency) / (1 - comfort), 0, 1);
    const inflate = (x) => Math.min(1, gamma * x);

    // B aims a hair past the goal: with the cap at exactly `need`, solver tolerance could leave
    // progress a few millionths short, and the leftover gap is too small for B to bother closing.
    const target = need > 0 ? need + NEED_MARGIN : 0;
    const plan = { pi: pi.map(inflate), atk: atk.map(inflate), v, heatCost, need: target, openCap: undefined };
    applyPosture(p, t, plan, opts.bPosture);
    // opts.bResult: an allocation B's LLM chose (see allocToResult), used instead of the LP
    const cached = (opts.cache && opts.cache.result) || opts.bResult;
    let result = cached || await solveLP(buildLP(p, m, plan.pi, plan.atk, plan));
    if (result.Status !== 'Optimal') throw new Error(`Round ${t}: solver returned "${result.Status}"`);
    const col = (name) => (result.Columns[name] ? result.Columns[name].Primal : 0);
    const clean = (x) => (Math.abs(x) < 1e-9 ? 0 : x);
    // Look-ahead B: one more unit of heat at i draws A's attention next round, costing about
    // v(t+1) * Theta * e_i * m'_i / H' (A's attention assumed proportional to heat shares)
    if (p.lookahead && !cached) {
      const hs = heatScale(p), e = exposure(p);
      const theta = (1 - (p.lookahead_dodge || 0)) * p.penalty_idle * sum(pi) + sum(atk);
      const w = p.lookahead_weight === undefined ? 1 : p.lookahead_weight;
      for (let it = 0; it < (p.lookahead_iters || 2); it++) {
        const hNext = sim.curr_h.map((h, i) => p.cooling_rate * h + hs[i] * (clean(col(`o_${i + 1}`)) + HEAT_COVERT * clean(col(`k_${i + 1}`))));
        const H = Math.max(1, sum(hNext));
        const mNext = m.slice();
        DIRECTED.forEach(([u, x]) => { const f = clean(col(fv(u, x))); mNext[u - 1] -= f; mNext[x - 1] += f; });
        plan.heatExtra = mNext.map((m, i) => w * worth(t + 1) * theta * e[i] * Math.max(0, m) / H);
        result = await solveLP(buildLP(p, m, plan.pi, plan.atk, plan));
        if (result.Status !== 'Optimal') throw new Error(`Round ${t}: solver returned "${result.Status}"`);
      }
    }
    if (opts.cache) opts.cache.result = result;
    return { need, roundsLeft, v, heatCost, urgency, comfort, gamma, plan, result };
  }

  // B's LLM allocation -> an LP-like result. Repairs it to be feasible: research and shipments are
  // non-negative, shipments only go to neighbours, each facility uses at most its stock (scaled
  // down if over), total research is within the budget (scaled down if over), no research where
  // labs are not allowed; whatever is left is idle. Returns { result, notes }.
  function allocToResult(sim, alloc) {
    const p = sim.params, m = sim.curr_m;
    const { NEIGHBORS } = net(p);
    const notes = [];
    const o = zeros(), k = zeros(), z = zeros();
    const ships = new Map();
    const pos = (x) => Math.max(0, +x || 0);
    (alloc.research || []).forEach((r) => {
      const i = (+r.facility) - 1;
      if (!(i >= 0 && i < N)) return;
      o[i] += pos(r.open); k[i] += pos(r.covert ?? r.discreet);
      if (p.deep_covert) z[i] += pos(r.deep_covert ?? r.zero_heat);
    });
    (alloc.ships || alloc.shipments || []).forEach((f) => {
      const u = +f.from, w = +f.to, x = pos(f.amount);
      if (!x) return;
      if (!(NEIGHBORS[u] || []).includes(w)) { notes.push(`dropped ${fmtN(x)} from F${u} to F${w} (not connected)`); return; }
      ships.set(`${u}_${w}`, (ships.get(`${u}_${w}`) || 0) + x);
    });
    if (p.inland_labs) IMPORT_NODES.forEach((i) => { if (o[i - 1] + k[i - 1] + z[i - 1] > 0) notes.push(`no research at port F${i}`); o[i - 1] = k[i - 1] = z[i - 1] = 0; });
    for (let i = 0; i < N; i++) {
      let out = 0;
      ships.forEach((x, key) => { if (+key.split('_')[0] === i + 1) out += x; });
      const used = o[i] + k[i] + z[i] + out;
      if (used > m[i] + 1e-9) {
        const f = used > 0 ? m[i] / used : 0;
        notes.push(`F${i + 1} used ${fmtN(used)} but has ${fmtN(m[i])}; scaled down`);
        o[i] *= f; k[i] *= f; z[i] *= f;
        ships.forEach((x, key) => { if (+key.split('_')[0] === i + 1) ships.set(key, x * f); });
      }
    }
    const R = sum(o) + sum(k) + sum(z);
    if (R > p.budget + 1e-9) {
      const f = p.budget / R;
      notes.push(`research ${fmtN(R)} is over the budget ${p.budget}; scaled down`);
      for (let i = 0; i < N; i++) { o[i] *= f; k[i] *= f; z[i] *= f; }
    }
    const Columns = {};
    for (let i = 0; i < N; i++) {
      let out = 0;
      ships.forEach((x, key) => { if (+key.split('_')[0] === i + 1) out += x; });
      Columns[`o_${i + 1}`] = { Primal: o[i] };
      Columns[`k_${i + 1}`] = { Primal: k[i] };
      Columns[`z_${i + 1}`] = { Primal: z[i] };
      Columns[`s_${i + 1}`] = { Primal: Math.max(0, m[i] - o[i] - k[i] - z[i] - out) };
    }
    ships.forEach((x, key) => { Columns[`f_${key}`] = { Primal: x }; });
    return { result: { Status: 'Optimal', Columns }, notes };
  }
  const fmtN = (x) => (Math.round(x * 10) / 10).toString();

  // Score one A action against a solved B plan, for stock m: units removed (seized + destroyed +
  // imports blocked) and B's progress, computed exactly as stepSim resolves a round.
  function scoreAction(p, m, result, a) {
    const { NEIGHBORS, DIRECTED } = net(p);
    const col = (name) => (result.Columns[name] ? result.Columns[name].Primal : 0);
    const clean = (x) => (Math.abs(x) < 1e-9 ? 0 : x);
    const o = [], k = [], s = [], z = [];
    for (let i = 1; i <= N; i++) {
      o.push(clean(col(`o_${i}`))); k.push(clean(col(`k_${i}`))); s.push(clean(col(`s_${i}`))); z.push(clean(col(`z_${i}`)));
    }
    const insp = zeros();
    if (a.kind === 'inspect') a.set.forEach((i) => { insp[i] = 1; });
    const struck = a.kind === 'facility' ? a.id - 1 : -1;
    const inflows = zeros();
    DIRECTED.forEach(([u, w]) => { const x = clean(col(fv(u, w))); if (x > 0 && u - 1 !== struck) inflows[w - 1] += x; });
    if (struck >= 0) { o[struck] = 0; k[struck] = 0; z[struck] = 0; s[struck] = 0; }
    const e = exposure(p);
    let progress = 0, seized = 0;
    for (let i = 0; i < N; i++) {
      progress += (1 - insp[i]) * p.alpha_open * o[i] + p.alpha_covert * k[i] + p.alpha_deep * z[i];
      seized += insp[i] * e[i] * (p.penalty_open * o[i] + p.penalty_covert * k[i] + p.penalty_idle * (s[i] + inflows[i]) + p.penalty_deep * z[i]);
    }
    const destroyed = struck >= 0 ? e[struck] * m[struck] : 0;
    const blocked = a.kind === 'blockade' ? p.import_amount * IMPORT_NODES.length : 0;
    return { removed: seized + destroyed + blocked, progress };
  }

  // The action an anticipating A plays against B's plan for marginals (pi, atk), computed on
  // stock estimate mA: the action that hurts that plan most (units removed minus B's progress).
  async function anticipateIdx(sim, t, pi, atk, mA, actions) {
    const p = sim.params;
    const { result } = await bRound(sim, t, pi, atk, mA, {});
    let best = 0, bestV = -Infinity;
    actions.forEach((a, k) => {
      const sc = scoreAction(p, mA, result, a);
      const val = sc.removed - sc.progress - (a.kind === 'facility' ? (p.strike_cost || 0) : 0);
      if (val > bestV + 1e-9) { bestV = val; best = k; }
    });
    return { best, bestV };
  }

  // A's estimate with recent inspection findings: a facility inspected in the last 2 rounds is
  // set to the stock found there; the rest of the known total is spread by the base estimate.
  function auditEstimate(sim, base, t) {
    const M = sum(sim.curr_m);
    const fresh = sim.auditObs.map((o) => o && t - o.t <= 2);
    const known = sum(sim.auditObs.map((o, i) => (fresh[i] ? o.m : 0)));
    const w = base.map((x, i) => (fresh[i] ? 0 : x));
    const W = sum(w), rest = Math.max(0, M - known), n = fresh.filter((f) => !f).length;
    return base.map((_, i) => (fresh[i] ? sim.auditObs[i].m : W > 0 ? rest * w[i] / W : rest / Math.max(1, n)));
  }

  async function rolloutScores(sim, actions, m0, ownProbs, t, trace) {
    const p = sim.params;
    const K = Math.max(1, Math.round(p.rollout_k || 3));
    const cands = new Set();
    ['inspect', 'facility', 'blockade'].forEach((kind) => {
      let best = -1;
      actions.forEach((a, k) => { if (a.kind === kind && (best < 0 || a.value > actions[best].value)) best = k; });
      if (best >= 0) cands.add(best);
    });
    cands.add(sample(ownProbs, makeRng((p.seed * 7 + t * 131 + 5) >>> 0)));
    const base = Object.assign({}, p, { a_policy: p.rollout_base || 'heat', b_posture: p.rollout_model_b || (p.b_posture === 'llm' ? 'baseline' : p.b_posture) });
    const scores = [];
    const drawIdx = sample(ownProbs, makeRng((p.seed * 7 + t * 131 + 5) >>> 0));
    for (const idx of [...cands].sort((x, y) => x - y)) {
      let tot = 0;
      const futures = [];
      for (let k = 0; k < K; k++) {
        const c = Object.assign({}, sim, {
          params: base, curr_m: m0.slice(), curr_h: sim.curr_h.slice(), history: sim.history.slice(),
          beliefW: sim.beliefW && sim.beliefW.slice(), auditObs: sim.auditObs.slice(), auditRng: makeRng(3), rng: makeRng((p.seed * 1000003 + t * 1009 + k * 17 + (p.rollout_crn ? 0 : idx)) >>> 0),
        });
        await stepSim(c, { forceIdx: idx });
        while (await stepSim(c)) { /* play out with the heat rule */ }
        const nStrikes = p.strike_cost ? c.history.slice(t).filter((s) => s.strike).length : 0;
        // Optional: an earlier breakout is worse (rollout_time_penalty per round of the game left)
        const early = c.cum_p >= p.breakout_goal && p.rollout_time_penalty ? p.rollout_time_penalty * (p.rounds - (c.end_round || p.rounds)) : 0;
        const cost = 1000 * (c.cum_p >= p.breakout_goal ? 1 : 0) + c.cum_p + (p.strike_cost || 0) * nStrikes + early;
        tot += cost;
        if (trace) {
          const first = c.history[t];
          futures.push({
            cost, breakout: c.cum_p >= p.breakout_goal, progress: c.cum_p, end_round: c.history.length,
            path: c.history.slice(t - 1).map((s) => s.cum_progress || 0),
            first: { removed: first.seized + first.destroyed + first.blocked, progress: first.progress },
            modes: c.history.slice(t).map((s) => (s.strike ? 'strike' : s.blockade ? 'blockade' : 'inspect')),
          });
        }
      }
      scores.push(trace ? { idx, action: actions[idx], score: tot / K, futures, draw: idx === drawIdx } : { idx, action: actions[idx], score: tot / K });
    }
    const best = scores.reduce((b, x) => (x.score < b.score - 1e-9 ? x : b)).idx;
    return { best, scores };
  }

  // Policy Rollout walkthrough: replay the game to the start of `round`, then show every piece
  // of A's rollout decision there: the state, A's heat estimate, the heat rule's probabilities,
  // the candidate actions and each candidate's K simulated futures (progress path and cost).
  async function rolloutExplain(params, stock, round, K) {
    const base = createSim(params, stock);
    for (let r = 1; r < round; r++) {
      if (!(await stepSim(base))) return null;
    }
    if (base.end_round || round > base.params.rounds) return null;
    const sim = Object.assign({}, base, { params: Object.assign({}, base.params, { rollout_k: K || base.params.rollout_k }) });
    const t = round;
    const est = assessA(sim, sim.type === 'H' ? sim.params.phi_high : sim.params.phi_low);
    const { m_hat, actions } = est;
    const probs = actions.map((a) => a.prob);
    const r = await rolloutScores(sim, actions, m_hat, probs, t, true);
    const kinds = ['inspect', 'facility', 'blockade'];
    const kindProb = Object.fromEntries(kinds.map((k) => [k, sum(actions.map((a, i) => (a.kind === k ? probs[i] : 0)))]));
    return {
      round, m: base.curr_m.slice(), h: base.curr_h.slice(), m_hat, total: sum(base.curr_m), progress: base.cum_p,
      history: base.history.map((s) => s.cum_progress || 0), kindProb, actions, probs, best: r.best, scores: r.scores,
      K: Math.max(1, Math.round(sim.params.rollout_k || 3)), goal: base.params.breakout_goal, rounds: base.params.rounds,
    };
  }

  // opts (used by compareRound): policy overrides p.a_policy; probsOnly returns A's action
  // probabilities without playing; forceIdx plays that action; cache reuses B's LP solution.
  async function stepSim(sim, opts = {}) {
    // Contested roads: last round's strike cuts the struck facility's roads this round
    if (sim.params.contested || sim.params._cut) {
      const cut = sim.params.contested ? (sim.cut || 0) : 0;
      if ((sim.params._cut || 0) !== cut) sim.params = Object.assign({}, sim.params, { _cut: cut });
    }
    const p = sim.params;
    const { DIRECTED } = net(p);
    const t = sim.history.length;
    let policy = opts.forceIdx !== undefined ? 'heat' : (opts.policy || p.a_policy);
    // A schedule: a different A policy for each round (policy iteration's output)
    if (policy === 'schedule') policy = (p.a_schedule && p.a_schedule[t - 1]) || 'heat';
    if (t > p.rounds || sim.end_round) return null;
    const { curr_m, curr_h } = sim;

    // Both types' policies are common knowledge; both list the same actions in the same order
    const low = assessA(sim, p.phi_low);
    const high = assessA(sim, p.phi_high);
    const { m_hat, actions } = sim.type === 'H' ? high : low;
    const pL = low.actions.map((a) => a.prob), pH = high.actions.map((a) => a.prob);
    // B can't see A's type, so it plans against the belief-weighted mix of the two policies
    const q = sim.q;
    let predicted = pL.map((x, k) => (1 - q) * x + q * pH[k]);
    // Intelligence-quality types: B predicts A with the belief-weighted mix over all five types
    let probsW = null;
    if (sim.beliefW) {
      probsW = INTEL_TYPES.map((w) => nestedLogit(p, curr_m.map((m, i) => w * m + (1 - w) * m_hat[i]), actions));
      predicted = actions.map((_, i) => sim.beliefW.reduce((acc, b, k) => acc + b * probsW[k][i], 0));
    }
    const { pi, atk } = marginals(actions, predicted);

    // B learns whether A anticipates it (b_learns): B holds a belief r that A is an
    // anticipator, i.e. plays the action that hurts B's heat-rule plan most. B can compute that
    // action itself (it sees the heat and knows A's estimate), so it plans against the mix
    // (1 - r) x heat rule + r x that action, and updates r by Bayes' rule after seeing A's move.
    let piB = pi, atkB = atk, antInfo = null, predB = predicted;
    if (p.b_learns) {
      const r = sim.r_ant;
      const ant = await anticipateIdx(sim, t, pi, atk, m_hat, actions);
      predB = predicted.map((x, k) => (1 - r) * x + r * (k === ant.best ? 1 : 0));
      ({ pi: piB, atk: atkB } = marginals(actions, predB));
      antInfo = { r, idx: ant.best };
    }

    // Country A draws one action from its policy: by default its own type's heat rule
    let ownProbs = probsW ? probsW[sim.intelK] : actions.map((a) => a.prob);
    let policyInfo = null;
    if (policy === 'corrected') {
      const est = correctedEstimate(sim);
      ownProbs = assessOn(sim, sim.type === 'H' ? p.phi_high : p.phi_low, est).actions.map((a) => a.prob);
      policyInfo = { estimate: est };
    } else if (policy === 'stage_eq') {
      // Resilient design: A diversifies its intelligence. a_est_w blends in a second source
      // (w x true stock); with audits on, what inspections found recently replaces the estimate.
      let mA = m_hat;
      if (p.a_est_w) mA = curr_m.map((m, i) => p.a_est_w * m + (1 - p.a_est_w) * m_hat[i]);
      if (p.audit_share) mA = auditEstimate(sim, mA, t);
      const r = await stageEquilibriumProbs(sim, actions, mA, t);
      ownProbs = r.probs;
      policyInfo = r.eq;
    } else if (policy === 'doctrine_game' || policy === 'doctrine_round') {
      ownProbs = doctrineProbs(actions, actions.map((a) => a.value), policy === 'doctrine_game' ? sim.doctrine : null);
      policyInfo = policy === 'doctrine_game' ? { doctrine: sim.doctrine } : null;
    } else if (policy === 'anticipate' || policy === 'anticipate_full') {
      // Anticipating A: B's plan is a known LP solved against the heat rule, so A solves it too
      // (on its heat estimate of the stock, or on the true stock as a benchmark) and plays the
      // action that hurts that plan most: units removed minus B's progress.
      const mA = policy === 'anticipate_full' ? curr_m : m_hat;
      const { best, bestV } = await anticipateIdx(sim, t, pi, atk, mA, actions);
      ownProbs = actions.map((_, k) => (k === best ? 1 : 0));
      policyInfo = { predicted_value: bestV };
    } else if (policy === 'anticipate_mix') {
      // Hide the anticipation: play the anticipating action with probability ant_mix and the
      // heat rule otherwise, so a learning B can't tell for sure which kind of A it faces.
      const { best } = await anticipateIdx(sim, t, pi, atk, m_hat, actions);
      const lam = p.ant_mix ?? 0.5;
      ownProbs = ownProbs.map((x, k) => (1 - lam) * x + (k === best ? lam : 0));
      policyInfo = { mix: lam };
    } else if (policy === 'anticipate2') {
      // Second-level anticipation: A knows B is learning (B's belief r follows from public
      // history), so it solves B's actual plan, made against B's mixed prediction, and hits that.
      const { best, bestV } = await anticipateIdx(sim, t, piB, atkB, m_hat, actions);
      ownProbs = actions.map((_, k) => (k === best ? 1 : 0));
      policyInfo = { predicted_value: bestV, level: 2 };
    } else if (policy === 'rollout' || policy === 'rollout_full') {
      // Rollout (one step of policy iteration): score each mode's best target, and the heat
      // rule's own draw, by playing the rest of the game K times with the heat rule against
      // B's LP; play the candidate with the lowest average score (1000 x breakout + progress).
      // Base policy whose own draw is a candidate: the heat rule, or the one-round equilibrium
      let baseProbs = ownProbs;
      if (p.rollout_base === 'stage_eq') baseProbs = (await stageEquilibriumProbs(sim, actions, m_hat, t)).probs;
      const r = await rolloutScores(sim, actions, policy === 'rollout_full' ? curr_m : m_hat, baseProbs, t);
      ownProbs = actions.map((_, k) => (k === r.best ? 1 : 0));
      policyInfo = { rollout: r.scores, full: policy === 'rollout_full' };
    } else if (policy === 'doctrine_inspect' || policy === 'doctrine_strike') {
      ownProbs = doctrineProbs(actions, actions.map((a) => a.value), policy === 'doctrine_inspect' ? 'inspect' : 'facility');
    }
    if (opts.probsOnly) return { actions, probs: ownProbs, m_hat };
    let choiceIdx = opts.forceIdx !== undefined ? opts.forceIdx : sample(ownProbs, sim.rng);
    // Random audits: in a share of rounds A inspects 3 facilities picked uniformly at random
    let audited = false;
    if (p.audit_share && opts.forceIdx === undefined && !opts.probsOnly) {
      if (sim.auditRng() < p.audit_share) {
        const ids = [];
        while (ids.length < 3) { const i = Math.floor(sim.auditRng() * N); if (!ids.includes(i)) ids.push(i); }
        ids.sort((a, b) => a - b);
        const k = actions.findIndex((a) => a.kind === 'inspect' && a.set.join(',') === ids.join(','));
        if (k >= 0) { choiceIdx = k; audited = true; }
      }
    }
    const choice = actions[choiceIdx];
    // After seeing the action, B updates its belief by Bayes' rule (pre-action state likelihoods)
    let qNext = q;
    let beliefW = null;
    if (probsW) {
      // Bayes' rule over the five intelligence types (the phi belief q is not used)
      const before = sim.beliefW.slice();
      let after = before;
      if (p.b_belief === 'bayes') {
        const post = before.map((b, k) => b * probsW[k][choiceIdx]);
        const tot = sum(post);
        if (tot > 0) after = post.map((x) => x / tot);
      }
      if (!opts.probsOnly) sim.beliefW = after;
      beliefW = { before, after, like: probsW.map((P) => P[choiceIdx]) };
    } else if (p.b_belief === 'bayes') {
      const denom = (1 - q) * pL[choiceIdx] + q * pH[choiceIdx];
      if (denom > 1e-300) qNext = q * pH[choiceIdx] / denom;
    }
    sim.q = qNext;
    if (antInfo) {
      const eps = 0.05;
      const la = choiceIdx === antInfo.idx ? 1 - eps : eps / (actions.length - 1);
      const lh = Math.max(1e-12, predicted[choiceIdx]);
      antInfo.like_ant = la; antInfo.like_heat = lh;
      antInfo.r_next = (antInfo.r * la) / (antInfo.r * la + (1 - antInfo.r) * lh);
      sim.r_ant = antInfo.r_next;
    }
    const insp = zeros();
    if (choice.kind === 'inspect') choice.set.forEach((i) => { insp[i] = 1; });
    // With audits on, A remembers the stock each inspection finds
    if (p.audit_share && choice.kind === 'inspect') choice.set.forEach((i) => { sim.auditObs[i] = { m: curr_m[i], t }; });
    const strike = choice.kind === 'facility' ? { kind: 'facility', id: choice.id } : null;
    const blockade = choice.kind === 'blockade';

    // ---- Country B's round parameters ----
    const T = p.rounds;
    const { need, roundsLeft, v, heatCost, urgency, comfort, gamma, plan, result } = await bRound(sim, t, piB, atkB, curr_m, opts);
    const col = (name) => (result.Columns[name] ? result.Columns[name].Primal : 0);
    const clean = (x) => (Math.abs(x) < 1e-9 ? 0 : x);

    const n_open = zeros(), n_covert = zeros(), s_idle = zeros(), n_deep = zeros();
    for (let i = 1; i <= N; i++) {
      n_deep[i - 1] = clean(col(`z_${i}`));
      n_open[i - 1] = clean(col(`o_${i}`));
      n_covert[i - 1] = clean(col(`k_${i}`));
      s_idle[i - 1] = clean(col(`s_${i}`));
    }
    const imports = zeros();
    // A blockade stops this round's imports
    if (!blockade) IMPORT_NODES.forEach((i) => { imports[i - 1] = p.import_amount; });
    const blocked = blockade ? p.import_amount * IMPORT_NODES.length : 0;

    // A strike lands first: the facility's whole stock is destroyed before any convoy leaves, so
    // nothing B planned there happens. Convoys arriving later in the round get through.
    const struckId = strike ? strike.id - 1 : -1;
    const flows = [];
    const inflows = zeros(), outflows = zeros();
    DIRECTED.forEach(([u, w]) => {
      const x = clean(col(fv(u, w)));
      if (x <= 0) return;
      const hit = u - 1 === struckId;
      if (!hit) {
        outflows[u - 1] += x;
        inflows[w - 1] += x;
      }
      if (x > 0.1) flows.push({ from: u, to: w, amount: x, destroyed: hit });
    });
    if (struckId >= 0) {
      n_open[struckId] = 0;
      n_covert[struckId] = 0;
      n_deep[struckId] = 0;
      s_idle[struckId] = 0;
    }

    // Open research at an inspected facility is intercepted; covert research survives.
    // Inspections seize a share of each use; arrivals are seized like idle stock.
    const prog_open = n_open.map((o, i) => (1 - insp[i]) * p.alpha_open * o);
    const prog_covert = n_covert.map((k, i) => p.alpha_covert * k + p.alpha_deep * n_deep[i]);
    const node_progress = prog_open.map((x, i) => x + prog_covert[i]);
    const e = exposure(p);
    const losses = insp.map((s, i) => s * e[i] * (
      p.penalty_open * n_open[i] + p.penalty_covert * n_covert[i] +
      p.penalty_idle * (s_idle[i] + inflows[i]) + p.penalty_deep * n_deep[i]));
    const seized = sum(losses);
    let destroyed = 0;
    if (strike) {
      // A hardened facility keeps 1 - exposure of its stock
      losses[struckId] = e[struckId] * curr_m[struckId];
      destroyed = losses[struckId];
      strike.destroyed = destroyed;
    }
    const progress = sum(node_progress);
    sim.cum_p += progress;
    sim.cum_s += seized;
    sim.cum_d += destroyed;
    sim.cum_b += blocked;
    // The game ends once cumulative progress reaches the breakout goal (C >= G)
    if (sim.cum_p >= p.breakout_goal) sim.end_round = t;

    const bestBy = (kind) => actions.filter((a) => a.kind === kind).reduce((b, a) => (!b || a.value > b.value ? a : b), null);
    const kindProb = (kind) => sum(actions.map((a, k) => (a.kind === kind ? ownProbs[k] : 0)));
    const state = {
      round: t,
      m: curr_m.slice(),
      h: curr_h.slice(),
      pi_est: piB,
      strike_est: atkB,
      posture: {
        gamma, urgency, need, rounds_left: roundsLeft,
        on_schedule: clamp((1 - urgency) / (1 - comfort), 0, 1),
        required_pace: need / roundsLeft, v, heat_cost: heatCost,
      },
      n_open, n_covert, n_deep, s_idle, prog_open, prog_covert, imports, losses,
      inspections: insp,
      strike,
      blockade,
      blocked,
      a_eval: {
        inspect: bestBy('inspect').value, best_strike: bestBy('facility'), m_hat,
        kind_probs: { inspect: kindProb('inspect'), facility: kindProb('facility'), blockade: kindProb('blockade') },
        choice_prob: ownProbs[choiceIdx],
        policy: opts.forceIdx !== undefined ? p.a_policy : policy,
        scheduled: p.a_policy === 'schedule',
        policy_info: policyInfo,
        llm: opts.llm || null,
        phi: sim.type === 'H' ? p.phi_high : p.phi_low,
      },
      a_type: sim.type,
      ant_belief: antInfo,
      network: p.network || 'current',
      cut: p._cut || 0,
      intel: probsW ? { k: sim.intelK, w: INTEL_TYPES[sim.intelK], belief: beliefW } : null,
      belief: { q, q_next: qNext, like_low: pL[choiceIdx], like_high: pH[choiceIdx] },
      destroyed,
      cum_destroyed: sim.cum_d,
      cum_blocked: sim.cum_b,
      node_progress, flows, inflows, outflows,
      progress, seized,
      cum_progress: sim.cum_p,
      cum_seized: sim.cum_s,
    };
    sim.history.push(state);

    sim.curr_m = curr_m.map((m, i) => Math.max(0, m - outflows[i] + inflows[i] - losses[i]) + imports[i]);
    const hs = heatScale(p);
    sim.curr_h = curr_h.map((h, i) => p.cooling_rate * h + hs[i] * (n_open[i] + HEAT_COVERT * n_covert[i]));
    // A struck facility is gutted, so its heat signature drops to zero instantly
    if (strike) sim.curr_h[struckId] = 0;
    // Contested roads: the struck facility's roads are cut next round
    sim.cut = p.contested && strike ? strike.id : 0;
    return state;
  }

  global.BreakoutSim = {
    N, EDGES, NETWORKS, net, makeRng, POSITIONS, IMPORT_NODES, REMOTE_NODES, INTEL_TYPES, NEIGHBORS, allocToResult, listActions: (sim) => assessA(sim, sim.params.phi_low).actions, DEFAULTS, exposure, heatScale, inspectionSets, compareRound, rolloutExplain,
    randomStockpile, createSim, stepSim, loadSolver, buildLP,
  };
})(window);
