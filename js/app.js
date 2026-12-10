/* Breakout Simulator UI: setup form, step-by-step playback, map overlay, charts, table. */
(function () {
  'use strict';

  const S = window.BreakoutSim;
  const N = S.N;
  const SVGNS = 'http://www.w3.org/2000/svg';
  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)');

  const PARAM_GROUPS = [
    {
      title: 'Country B economics', open: true, params: [
        { key: 'v_material', label: 'Materiel value', min: 0.5, max: 5, step: 0.1, dp: 1, help: 'Value of a unit of stockpile kept for future rounds. Falls linearly to zero by the deadline' },
        { key: 'heat_aversion', label: 'Heat aversion', min: 0, max: 0.5, step: 0.01, dp: 2, help: 'Each unit of heat B creates costs this many units of next round’s materiel value' },
        { key: 'c_trans', label: 'Transport cost', min: 0.01, max: 1, step: 0.01, dp: 2 },
        { key: 'import_amount', label: 'Imports per port', min: 0, max: 10, step: 1, dp: 0, help: 'Arrives each round at each of the port facilities 1–3' },
        { key: 'budget', label: 'Budget', min: 10, max: 300, step: 1, dp: 0, help: 'Max materiel B can put into research (open + covert) per round, across all facilities' },
      ],
    },
    {
      title: 'Country B risk attitude', open: true, params: [
        { key: 'risk_aversion', label: 'Caution', min: 0, max: 3, step: 0.1, dp: 1, help: 'When on schedule, B plans as if A’s threats were this many times as likely (1 = A’s real odds). Slides to 1 as B falls behind' },
        { key: 'comfort', label: 'Comfort threshold', min: 0.3, max: 0.95, step: 0.05, dp: 2, help: 'B is fully cautious while the pace it needs is under this share of its top pace (whole budget in open research), and drops all caution once it needs its top pace' },
      ],
    },
    {
      title: 'Research speed', open: true, params: [
        { key: 'alpha_open', label: 'Open speed', min: 0.5, max: 2, step: 0.1, dp: 1 },
        { key: 'alpha_covert', label: 'Covert speed', min: 0.05, max: 1, step: 0.05, dp: 2 },
      ],
    },
    {
      title: 'Detection & seizure', explore: true, open: false, params: [
        { key: 'penalty_open', label: 'Open seizure rate', min: 0.2, max: 1, step: 0.05, dp: 2 },
        { key: 'penalty_covert', label: 'Covert seizure rate', min: 0, max: 0.5, step: 0.05, dp: 2 },
        { key: 'penalty_idle', label: 'Idle seizure rate', min: 0.1, max: 1, step: 0.05, dp: 2 },
        { key: 'cooling_rate', label: 'Heat cooling (λ)', min: 0.1, max: 0.9, step: 0.05, dp: 2, help: 'Fraction of heat that persists each round' },
      ],
    },
    {
      title: 'Country A strategy', open: true, params: [
        { key: 'allow_strikes', type: 'toggle', label: 'Allow strikes', help: 'A may forfeit all inspections to destroy everything at one facility' },
        { key: 'phi_low', explore: true, label: 'Low-type confidence ϕL', min: 0.05, max: 1, step: 0.05, dp: 2, help: 'How much a low-intelligence A trusts heat as a guide to B’s materiel. Inspections and strikes are discounted by this; a blockade’s haul is certain' },
        { key: 'phi_high', label: 'A’s confidence in heat ϕ', min: 0.05, max: 1, step: 0.05, dp: 2, help: 'How much A trusts heat as a guide to B’s materiel; inspections and strikes are discounted by it.' },
        { key: 'prior_high', explore: true, label: 'Prior Pr(high type)', min: 0, max: 1, step: 0.05, dp: 2, help: 'q₁: B’s starting belief that A is the high type. Also the odds used when the type is drawn at random' },
        { key: 'rollout_k', label: 'Rollout futures K', min: 1, max: 5, step: 1, dp: 0, help: 'With the rollout policy: how many simulated futures A plays out from each candidate action. Each game takes a few seconds per K' },
        { key: 'ant_mix', label: 'Share of rounds A anticipates', min: 0, max: 1, step: 0.05, dp: 2, help: 'With “Anticipate B some of the time”: probability A plays the anticipating action instead of the heat rule' },
        { key: 'zeta', label: 'Mode randomness ζ', min: 0, max: 30, step: 0.5, dp: 1, help: 'A picks inspect, strike or blockade with odds ∝ exp(best score / ζ), then that mode’s best target. Larger ζ makes A less predictable; 0 = always the best mode' },
      ],
    },
    {
      title: 'Look-ahead B', explore: true, open: true, params: [
        { key: 'lookahead', type: 'toggle', label: 'B looks one round ahead', help: 'B prices the heat it makes by how much it will draw A’s inspections and strikes next round (assuming A’s attention follows heat shares), instead of only the small heat-aversion cost. Off in the report' },
        { key: 'lookahead_weight', label: 'Look-ahead weight', min: 0.05, max: 2, step: 0.05, dp: 2, help: 'Share of that expected next-round loss B counts. 1 = all of it' },
        { key: 'lookahead_dodge', type: 'toggle', label: 'Count only strikes', help: 'B can ship stock out before an inspection it sees coming, but not before a strike. On: the look-ahead counts only strikes' },
      ],
    },
    {
      title: 'Three research levels', explore: true, open: true, params: [
        { key: 'deep_covert', type: 'toggle', label: 'Add zero-heat covert research', help: 'B gets three levels: open, discreet (the report’s covert research, renamed) and covert, which makes no heat at all but gives less progress. Off in the report' },
        { key: 'alpha_deep', label: 'Covert speed (level 3)', min: 0.05, max: 0.35, step: 0.05, dp: 2, help: 'Progress per unit of covert research. Discreet research gives 0.35' },
        { key: 'penalty_deep', label: 'Covert seizure rate (level 3)', min: 0, max: 0.3, step: 0.05, dp: 2, help: 'Share of covert research seized if A inspects the facility. Discreet research loses 0.10' },
      ],
    },
    {
      title: 'Spreading B’s stock', explore: true, open: true, params: [
        { key: 'inland_labs', type: 'toggle', label: 'Labs inland only', help: 'The ports (1–3) receive imports, store and ship, but research happens only at facilities 4–10, so stock must travel inland to make progress. B values a unit at a port below one at a lab. Off in the report; a budget near 120 restores its balance' },
        { key: 'port_value', label: 'Value of stock at a port', min: 0.1, max: 1, step: 0.05, dp: 2, help: 'With labs inland only: how much B values a unit at a port, relative to a unit at a lab. Lower values push stock inland sooner' },
        { key: 'spread_cap_on', type: 'toggle', label: 'Per-facility research cap', help: 'Each facility can put at most the amount below into research (open + covert) per round, so B can’t pour its whole budget into a few coastal sites. Off in the report' },
        { key: 'spread_cap_amt', label: 'Research cap per facility', min: 5, max: 60, step: 1, dp: 0, help: 'Used when the cap is on. With a cap of 20, B breaks out far more often at budget 80; a budget near 70 restores the report’s balance' },
        { key: 'spread_harden_on', type: 'toggle', label: 'Hardened inland sites', help: 'Inland facilities (4–10) lose only part of what an inspection or strike would take at a port, so stock is safer away from the coast. Off in the report' },
        { key: 'spread_harden_amt', label: 'Inland hardening', min: 0.1, max: 0.9, step: 0.05, dp: 2, help: 'Share of losses an inland facility avoids when hardening is on. At 0.5, a budget near 57 restores the report’s balance (60–62 with the cap on too)' },
        { key: 'remote_access', type: 'toggle', label: 'Hard-to-reach sites behind the mountain', help: 'Getting inspectors to 7–10 takes more time and resources: a round of inspections covers 3 of facilities 1–6, or 1 of 7–10 plus 1 of 1–6. Strikes are unchanged. Off in the report' },
      ],
    },
    {
      title: 'Resilient design', open: true, params: [
        { key: 'remote_on', type: 'toggle', label: 'Quiet sites behind the mountain', help: 'Facilities 7–10 give off less heat per unit of research (more discreet), so A’s heat-based estimate undercounts them and B pays less for the heat it makes there. This is the attack on A’s intelligence in the report’s resilient-design result; off in the nominal game' },
        { key: 'remote_amt', label: 'Heat at 7–10 (share of normal)', min: 0, max: 0.9, step: 0.05, dp: 2, help: 'Used when quiet sites are on. At 0.1, a budget near 65–70 restores the report’s balance; at 0 (A sees no heat there at all), a budget near 55' },
        { key: 'a_est_w', label: 'Second intelligence source w', min: 0, max: 1, step: 0.05, dp: 2, help: 'With the one-round equilibrium: A solves it on w × the true stock + (1 − w) × its heat estimate, as if an audit or insider channel reported part of the truth. 0 in the report’s nominal game' },
        { key: 'audit_share', label: 'Random audits (share of rounds)', min: 0, max: 0.5, step: 0.05, dp: 2, help: 'With the one-round equilibrium: in this share of rounds A inspects 3 facilities picked at random. What any inspection finds replaces the estimate at that facility for 2 rounds. 0 in the report’s nominal game' },
      ],
    },
    {
      title: 'Game length', open: false, params: [
        { key: 'rounds', label: 'Rounds', min: 5, max: 40, step: 1, dp: 0 },
        { key: 'breakout_goal', label: 'Breakout goal', min: 200, max: 5000, step: 100, dp: 0 },
      ],
    },
  ];
  const PARAM_DEFS = PARAM_GROUPS.flatMap((g) => g.params);
  // With three research levels on, the report's covert research is called discreet
  const lvl2 = () => (sim && sim.params.deep_covert ? 'Discreet' : 'Covert');
  // Page-only settings: each spread option is a toggle plus an amount; the engine sees
  // site_cap and inland_hardening (0 = off)
  const UI_DEFAULTS = { a_est_w: 0, audit_share: 0, spread_cap_on: 0, spread_cap_amt: 20, spread_harden_on: 0, spread_harden_amt: 0.5, remote_on: 0, remote_amt: 0.1, remote_access: 0 };
  const MODEL_DEFAULTS = Object.assign({}, S.DEFAULTS, UI_DEFAULTS);

  // ---------- Workshop 2 experiments ----------
  const POLICY_TEXT = {
    heat: {
      name: 'the heat rule',
      short: 'Splits the stock it can’t see in proportion to heat, picks a mode by softmax, then hits the hottest targets.',
      long: 'Under the report’s heat rule A always targets the hottest facilities. B’s LP knows this, so it moves stock out of a hot facility before the inspection it can predict.',
    },
    corrected: {
      name: 'the corrected heat reading',
      short: 'Heat decays at a known rate, so A reads last round’s research as h − λh(before) instead of treating old heat as stock; the rest is spread evenly.',
      long: 'Reading research from heat correctly, with no other change, is worth more than any exploration rule we tried (exploration-trap branch): the heat rule’s main mistake is misreading its own signal.',
    },
    stage_eq: {
      name: 'the one-round equilibrium',
      short: 'Each round A solves the one-round zero-sum game on its heat estimate (one LP) and plays the minimax mix of inspections, strikes and blockade.',
      long: 'The equilibrium spreads its inspections over several facilities, so B can’t dodge them by moving stock, and it never blockades (stage-game branch). It holds B to zero breakouts in our 100-seed batches against every B strategy.',
    },
    doctrine_game: {
      name: 'the doctrine mix (fixed per game)',
      short: 'Fictitious play’s equilibrium of the doctrine game: A commits for the whole game to always inspecting (29%) or always striking (71%).',
      long: 'Always-inspect stops a rushing B but fails against the baseline B, and always-strike is the reverse, like matching pennies. Fictitious play converges to this mix from every starting history (fictitious-play branch).',
    },
    doctrine_round: {
      name: 'the doctrine mix (redrawn each round)',
      short: 'The same two doctrines, but A redraws between them every round, which the fictitious-play menu did not include.',
      long: 'Redrawing every round, a strategy that was not on the fictitious-play menu, does far better than the menu’s equilibrium: an equilibrium is only as good as the menu it is computed over.',
    },
    llm: {
      name: 'the LLM’s choice',
      short: 'Each round an LLM (through OpenRouter) gets the rules, the history and what A can see (heat, B’s total stock, past results) and picks A’s action, which is then played. Set the key and model in the LLM player panel.',
      long: 'An LLM playing A sees only what A can see. If its answer is not a legal action, A falls back to the heat rule for that round.',
    },
    anticipate: {
      name: 'anticipating B’s plan',
      short: 'B’s plan is a known LP solved against the heat rule, so A solves that LP itself on its heat estimate of the stock and plays the action that hurts the predicted plan most (units removed minus B’s progress).',
      long: 'Anticipating B turns B’s predictability against it: A inspects where B is about to move and research, not where the heat was. It holds B to zero breakouts in 100-seed batches against all five B strategies and removes more stock than the one-round equilibrium (481 vs 469 units per game against the baseline B).',
    },
    rollout: {
      name: 'rollout',
      short: 'Each round A takes the heat rule’s best inspection, best strike, blockade and the heat rule’s own pick, plays the rest of the game K times from each (heat rule vs B’s LP, starting from A’s heat estimate), and plays the one that leaves B worst off.',
      long: 'Rollout is one step of policy iteration over the heat rule: same signals, but A simulates the consequences before acting.',
    },
    doctrine_inspect: {
      name: 'always inspect',
      short: 'Every round A inspects the three facilities with the best inspection score under its heat estimate.',
      long: 'A single-mode doctrine.',
    },
    doctrine_strike: {
      name: 'always strike',
      short: 'Every round A strikes the facility with the best strike score under its heat estimate.',
      long: 'A single-mode doctrine.',
    },
    anticipate_mix: {
      name: 'anticipation, some of the time',
      short: 'Each round A plays the anticipating action with the probability set by “Share of rounds A anticipates” (Country A strategy settings) and the heat rule otherwise, so a learning B can’t be sure what A is.',
      long: 'Hiding the anticipation keeps a learning B from dodging it.',
    },
    anticipate2: {
      name: 'second-level anticipation',
      short: 'A knows B is learning (B’s belief follows from the public history), so it solves the plan B actually makes against its mixed prediction and hits that.',
      long: 'One level ahead of a learning B.',
    },
    schedule: {
      name: 'the policy-iteration schedule',
      short: 'A switches policy by stage of the game, following the schedule that policy iteration learned (see “Four results” › Policy iteration, where you can pick the menu and strike cost).',
      long: 'The schedule is the end point of policy iteration over one policy per 4-round stage.',
    },
    rollout_full: {
      name: 'rollout from the true stock',
      short: 'Rollout, but the simulations start from the true stock (a benchmark: A could not see this).',
      long: 'With the true stock, rollout nearly eliminates breakouts.',
    },
    anticipate_full: {
      name: 'anticipating B’s plan with the true stock',
      short: 'The same, but A solves B’s LP on the true stock (a benchmark: A could not see this). It always plays the best single action in hindsight.',
      long: 'With the true stock, anticipation reproduces the best single action every round; the heat-estimate version usually lands on it or close to it.',
    },
  };
  const POSTURE_TEXT = {
    llm: 'Each round an LLM sees B’s full state and history and chooses B’s research and shipments itself, instead of the LP. Set the key and model in the LLM player panel.',
    baseline: 'The report’s LP: weighs progress now against stock kept and heat made.',
    rush: 'Maximizes this round’s expected progress; ignores leftover stock and heat.',
    stealth: 'Prices heat three times as high, so it leans on covert research.',
    cautious: 'Plans as if A’s inspections and strikes were twice as likely.',
    stash_surge: 'Covert research only for the first quarter of the game, then rushes.',
  };

  // ---------- state ----------
  let applied = null;          // { params, stock }
  let sim = null;
  let view = 0;                // round currently displayed
  let selected = 5;
  let playing = false;
  let playTimer = null;
  let solveTarget = 0;
  let solverReady = false;

  const $ = (id) => document.getElementById(id);
  const fmt = (x, dp = 1) => (Math.abs(x) < 0.05 && dp > 0 ? 0 : x).toLocaleString(undefined, { minimumFractionDigits: dp, maximumFractionDigits: dp });
  const sum = (a) => a.reduce((s, x) => s + x, 0);
  const svg = (tag, attrs = {}, parent) => {
    const el = document.createElementNS(SVGNS, tag);
    for (const k in attrs) el.setAttribute(k, attrs[k]);
    if (parent) parent.appendChild(el);
    return el;
  };
  const maxRound = () => sim.params.rounds;
  // The last playable round: earlier than maxRound() if B breaks out first
  const lastRound = () => sim.end_round ?? maxRound();
  const solvedRound = () => sim.history.length - 1;

  // ---------- setup form ----------
  function buildForm() {
    const grid = $('stock-grid');
    for (let i = 1; i <= N; i++) {
      const cell = document.createElement('div');
      cell.className = 'stock-cell';
      cell.innerHTML = `<label for="stock-${i}">F${i}</label>
        <input id="stock-${i}" type="number" inputmode="decimal" min="0" step="1" aria-label="Facility ${i} starting stockpile">`;
      grid.appendChild(cell);
    }

    const host = $('param-groups');
    PARAM_GROUPS.forEach((g) => {
      const d = document.createElement('details');
      d.className = 'group';
      if (g.explore) d.dataset.explore = '';
      d.open = g.open;
      d.innerHTML = `<summary class="group-toggle"><span>${g.title}</span><svg class="ic" aria-hidden="true"><use href="#i-chev"/></svg></summary>`;
      g.params.forEach((p) => {
        const row = document.createElement('div');
        row.className = 'param';
        if (p.explore) row.dataset.explore = '';
        const helpId = p.help ? `help-${p.key}` : '';
        if (p.type === 'toggle') {
          row.classList.add('param-toggle');
          row.innerHTML = `
            <label for="p-${p.key}">${p.label}</label>
            <input type="checkbox" id="p-${p.key}" name="${p.key}"${helpId ? ` aria-describedby="${helpId}"` : ''}>
            ${p.help ? `<span class="help" id="${helpId}">${p.help}</span>` : ''}`;
          d.appendChild(row);
          return;
        }
        row.innerHTML = `
          <label for="p-${p.key}">${p.label}</label>
          <output id="o-${p.key}" for="p-${p.key}"></output>
          <input type="range" id="p-${p.key}" name="${p.key}" min="${p.min}" max="${p.max}" step="${p.step}"${helpId ? ` aria-describedby="${helpId}"` : ''}>
          ${p.help ? `<span class="help" id="${helpId}">${p.help}</span>` : ''}`;
        d.appendChild(row);
      });
      host.appendChild(d);
    });

    setForm(Object.assign({}, MODEL_DEFAULTS), S.randomStockpile(S.DEFAULTS.seed));

    const onInput = (e) => {
      if (e.target.type === 'range') syncRange(e.target);
      updateStockTotal();
      updateTypeLabels();
      scheduleApply();
    };
    // The sliders sit in their own panel lower on the page, outside the setup form
    $('setup-form').addEventListener('input', onInput);
    $('params-panel').addEventListener('input', onInput);
    $('setup-form').addEventListener('submit', (e) => {
      e.preventDefault();
      applyForm();
    });
    $('btn-random').addEventListener('click', () => {
      const seed = parseInt($('p-seed').value, 10) || 0;
      readStockInputs(S.randomStockpile(seed));
      updateStockTotal(); scheduleApply();
    });
    $('btn-even').addEventListener('click', () => {
      readStockInputs(new Array(N).fill(20));
      updateStockTotal(); scheduleApply();
    });
  }

  function syncRange(input) {
    const def = PARAM_DEFS.find((p) => `p-${p.key}` === input.id);
    const v = parseFloat(input.value);
    $(`o-${def.key}`).textContent = fmt(v, def.dp);
    const pct = ((v - def.min) / (def.max - def.min)) * 100;
    input.style.setProperty('--pct', pct + '%');
  }
  function readStockInputs(stock) {
    stock.forEach((v, i) => { $(`stock-${i + 1}`).value = Math.round(v * 10) / 10; });
  }
  function setForm(params, stock) {
    PARAM_DEFS.forEach((p) => {
      const el = $(`p-${p.key}`);
      if (p.type === 'toggle') { el.checked = !!params[p.key]; return; }
      el.value = params[p.key];
      syncRange(el);
    });
    $('p-seed').value = params.seed;
    $('p-a_policy').value = params.a_policy;
    $('p-b_posture').value = params.b_posture;
    $('p-type_model').value = params.type_model || 'phi';
    $('p-intel_level').value = String(params.intel_level ?? 'random');
    document.querySelector(`input[name="a_type"][value="${params.a_type}"]`).checked = true;
    $('p-b_belief').value = params.b_belief;
    $('p-network').value = params.network || 'current';
    $('p-contested').checked = !!params.contested;
    $('p-b_learns').checked = !!params.b_learns;
    readStockInputs(stock);
    updateStockTotal();
    updateTypeLabels();
  }
  function readForm() {
    const params = {
      seed: parseInt($('p-seed').value, 10) || 0,
      a_type: document.querySelector('input[name="a_type"]:checked').value,
      b_belief: $('p-b_belief').value,
      a_policy: $('p-a_policy').value,
      b_posture: $('p-b_posture').value,
      type_model: $('p-type_model').value,
      intel_level: $('p-intel_level').value === 'random' ? 'random' : +$('p-intel_level').value,
      network: $('p-network').value,
      a_schedule: $('p-a_policy').value === 'schedule' ? piSchedule() : undefined,
      contested: $('p-contested').checked ? 1 : 0,
      b_learns: $('p-b_learns').checked ? 1 : 0,
    };
    PARAM_DEFS.forEach((p) => {
      const el = $(`p-${p.key}`);
      params[p.key] = p.type === 'toggle' ? (el.checked ? 1 : 0) : parseFloat(el.value);
    });
    params.site_cap = params.spread_cap_on ? params.spread_cap_amt : 0;
    params.inland_hardening = params.spread_harden_on ? params.spread_harden_amt : 0;
    params.remote_heat = params.remote_on ? params.remote_amt : 1;
    const stock = [];
    for (let i = 1; i <= N; i++) stock.push(Math.max(0, parseFloat($(`stock-${i}`).value) || 0));
    return { params, stock };
  }
  // Show the current confidence values on the type buttons
  function updateExperimentHints() {
    $('a-policy-hint').textContent = POLICY_TEXT[$('p-a_policy').value].short;
    $('b-posture-hint').textContent = POSTURE_TEXT[$('p-b_posture').value];
  }
  const TYPE_HINT = {
    phi: 'A’s private intelligence capability, fixed for the whole game. Random draws it from the prior using the seed.',
    intel: 'Each level sees w × the true stock + (1 − w) × its heat estimate, and picks a mode, then a target, by logit. B starts at 20% on each level and updates by Bayes’ rule. Under the heat-rule policy only.',
  };
  function updateTypeLabels() {
    updateExperimentHints();
    const intel = $('p-type_model').value === 'intel';
    $('intel-level-row').hidden = !intel;
    $('phi-type-row').hidden = intel;
    $('type-hint').textContent = TYPE_HINT[intel ? 'intel' : 'phi'];
    $('type-phi-L').textContent = `ϕ ${fmt(parseFloat($('p-phi_low').value), 2)}`;
    $('type-phi-H').textContent = `ϕ ${fmt(parseFloat($('p-phi_high').value), 2)}`;
    $('type-phi-random').textContent = `${fmt(parseFloat($('p-prior_high').value) * 100, 0)}% high`;
  }
  function updateStockTotal() {
    $('stock-total').textContent = `${fmt(sum(readForm().stock), 0)} units`;
  }
  // Changes apply as they're made: the game is re-run from scratch up to the round on screen
  let applyTimer = null;
  function scheduleApply() {
    clearTimeout(applyTimer);
    applyTimer = setTimeout(() => {
      if (JSON.stringify(readForm()) !== JSON.stringify(applied)) applyForm(view);
    }, 250);
  }
  function applyForm(keepRound = 0) {
    clearTimeout(applyTimer);
    stopPlay();
    applied = readForm();
    sim = S.createSim(applied.params, applied.stock);
    llmMoves = {};
    $('llm-out').innerHTML = '';
    view = 0;
    solveTarget = 0;
    $('scrubber').max = maxRound();
    $('top-rounds').textContent = maxRound();
    render();
    if (keepRound > 0) goTo(keepRound);
  }

  // ---------- solving & playback ----------
  // One solve loop at a time; if the game is reset mid-loop it carries on with the new game.
  let solveRun = null;
  function ensureSolved(target) {
    solveTarget = Math.max(solveTarget, Math.min(target, maxRound()));
    if (!solveRun) solveRun = runSolves().finally(() => { solveRun = null; });
    return solveRun;
  }
  async function runSolves() {
    showOverlay(true);
    try {
      while (solvedRound() < Math.min(solveTarget, lastRound())) {
        const current = sim;
        const r = solvedRound() + 1;
        $('map-overlay-text').textContent = `Solving round ${r}…`;
        if (llmSide() !== 'off' && !llmMoves[r]) {
          $('map-overlay-text').textContent = `Asking the LLM about round ${r}…`;
          llmMoves[r] = await llmMove(current, llmSide());
          if (current !== sim) continue;
          renderLLMLog(r);
        }
        await S.stepSim(current, llmMoves[r] || {});
        if (current !== sim) continue;
        if (llmMoves[r]) renderLLMLog(r);
        updateScrubSolved();
        // Yield so the overlay paints between rounds
        await new Promise((r) => setTimeout(r, 0));
      }
    } catch (err) {
      console.error(err);
      stopPlay();
      showToast(`Couldn't solve the round: ${err.message}`);
      setSolverChip('error', 'Solver error');
    } finally {
      showOverlay(false);
    }
  }

  async function goTo(r) {
    if (!sim) return;
    const current = sim;
    r = Math.max(0, Math.min(lastRound(), r));
    if (r > solvedRound()) {
      await ensureSolved(r);
      // A reset while waiting starts its own navigation
      if (current !== sim) return;
      r = Math.min(r, solvedRound());
    }
    view = r;
    render();
  }

  function togglePlay() { playing ? stopPlay() : startPlay(); }
  function startPlay() {
    if (view >= lastRound()) view = 0;
    playing = true;
    updatePlayButton();
    tick();
  }
  async function tick() {
    if (!playing) return;
    await goTo(view + 1);
    if (!playing) return;
    if (view >= lastRound()) { stopPlay(); return; }
    playTimer = setTimeout(tick, parseInt($('speed').value, 10));
  }
  function stopPlay() {
    playing = false;
    clearTimeout(playTimer);
    updatePlayButton();
  }
  function updatePlayButton() {
    const b = $('btn-play');
    b.querySelector('use').setAttribute('href', playing ? '#i-pause' : '#i-play');
    b.querySelector('span').textContent = playing ? 'Pause' : 'Play';
    b.setAttribute('aria-label', playing ? 'Pause' : 'Play');
  }

  function showOverlay(on) {
    clearTimeout(showOverlay.t);
    // Only show the indicator if a solve takes noticeably long
    if (on) showOverlay.t = setTimeout(() => { $('map-overlay').hidden = false; }, 180);
    else $('map-overlay').hidden = true;
  }
  function setSolverChip(kind, text) {
    const c = $('solver-chip');
    c.classList.remove('ready', 'error');
    if (kind) c.classList.add(kind);
    c.querySelector('.chip-text').textContent = text;
    c.title = text;
  }
  function showToast(msg) {
    const t = $('toast');
    t.textContent = msg;
    t.hidden = false;
    clearTimeout(showToast.t);
    showToast.t = setTimeout(() => { t.hidden = true; }, 6000);
  }

  // ---------- map ----------
  const nodeEls = {};
  function buildMap() {
    const layer = $('layer-nodes');
    for (let i = 1; i <= N; i++) {
      const [cx, cy] = S.POSITIONS[i];
      const g = svg('g', { class: 'fac', tabindex: 0, role: 'button', 'data-id': i }, layer);
      svg('circle', { class: 'tint', cx, cy, r: 94, fill: 'var(--amber)', 'fill-opacity': 0 }, g);
      svg('circle', { class: 'heat-track', cx, cy, r: 112 }, g);
      const arc = svg('circle', {
        class: 'heat-arc', cx, cy, r: 112, pathLength: 100, 'stroke-dasharray': '0 100',
        transform: `rotate(-90 ${cx} ${cy})`,
      }, g);
      svg('circle', { class: 'sel-ring', cx, cy, r: 136 }, g);
      const mat = svg('text', { class: 'mat', x: cx, y: cy + 30 }, g);
      const heat = svg('text', { class: 'heat-txt', x: cx, y: cy + 68 }, g);
      svg('circle', { class: 'hit', cx, cy, r: 120 }, g);
      g.addEventListener('click', () => select(i));
      g.addEventListener('keydown', (e) => {
        if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); select(i); }
      });
      nodeEls[i] = { g, arc, mat, heat, tint: g.querySelector('.tint') };
    }
  }

  function tweenText(el, to, dp, suffix = '') {
    const from = el._val ?? to;
    el._val = to;
    cancelAnimationFrame(el._raf);
    if (reduceMotion.matches || from === to) { el.textContent = fmt(to, dp) + suffix; return; }
    const t0 = performance.now(), dur = 520;
    const stepFn = (now) => {
      const k = Math.min(1, (now - t0) / dur);
      const e = 1 - Math.pow(1 - k, 3);
      el.textContent = fmt(from + (to - from) * e, dp) + suffix;
      if (k < 1) el._raf = requestAnimationFrame(stepFn);
    };
    el._raf = requestAnimationFrame(stepFn);
  }

  // Roads that differ from the report's network (painted on the map): added roads dashed,
  // removed roads crossed out, and roads cut by last round's strike (contested) in red
  function renderRoads(st) {
    const layer = $('layer-roads');
    layer.innerHTML = '';
    const net = st.network || (sim && sim.params.network) || 'current';
    const key = ([u, v]) => `${Math.min(u, v)}-${Math.max(u, v)}`;
    const base = new Set(S.EDGES.map(key));
    const now = S.NETWORKS[net] || S.EDGES;
    const nowSet = new Set(now.map(key));
    const line = ([u, v], cls) => {
      const [x1, y1] = S.POSITIONS[u], [x2, y2] = S.POSITIONS[v];
      svg('line', { class: cls, x1, y1, x2, y2 }, layer);
      return [(x1 + x2) / 2, (y1 + y2) / 2];
    };
    const cross = ([mx, my], cls) => {
      svg('path', { class: cls, d: `M${mx - 34} ${my - 34} L${mx + 34} ${my + 34} M${mx - 34} ${my + 34} L${mx + 34} ${my - 34}` }, layer);
    };
    now.forEach((e) => { if (!base.has(key(e))) line(e, 'road-added'); });
    S.EDGES.forEach((e) => { if (!nowSet.has(key(e))) cross(line(e, 'road-removed'), 'road-x'); });
    $('lg-roads').hidden = net === 'current' && !st.cut;
    if (st.cut) now.forEach((e) => { if (e[0] === st.cut || e[1] === st.cut) cross(line(e, 'road-cut'), 'road-x'); });
  }
  function renderMap(st) {
    renderRoads(st);
    for (let i = 1; i <= N; i++) {
      const el = nodeEls[i];
      const m = st.m[i - 1], h = st.h[i - 1];
      const hn = Math.min(1, h / 50);
      el.arc.setAttribute('stroke-dasharray', `${(hn * 100).toFixed(2)} 100`);
      el.tint.setAttribute('fill-opacity', (hn * 0.45).toFixed(3));
      tweenText(el.mat, m, 0);
      el.heat.textContent = `HEAT ${fmt(h, 1)}`;
      el.g.classList.toggle('selected', i === selected);
      const insp = st.inspections[i - 1] > 0;
      const hit = isStruck(st, i);
      el.g.setAttribute('aria-label',
        `Facility ${i}: ${fmt(m, 1)} units, heat ${fmt(h, 1)}${insp ? ', inspected this round' : ''}${hit ? ', struck this round' : ''}`);
      el.g.setAttribute('aria-pressed', i === selected ? 'true' : 'false');
    }

    // Flows + imports
    const flowLayer = $('layer-flows');
    flowLayer.replaceChildren();
    const labels = $('layer-labels');
    labels.replaceChildren();

    st.flows.forEach((f) => {
      const [x1, y1] = S.POSITIONS[f.from];
      const [x2, y2] = S.POSITIONS[f.to];
      const d = Math.hypot(x2 - x1, y2 - y1), ux = (x2 - x1) / d, uy = (y2 - y1) / d;
      const sx = x1 + ux * 124, sy = y1 + uy * 124, ex = x2 - ux * 150, ey = y2 - uy * 150;
      const w = 7 + Math.min(12, f.amount / 2.5);
      const g = svg('g', { class: 'fade-in' }, flowLayer);
      svg('line', { class: 'flow-casing', x1: sx, y1: sy, x2: ex, y2: ey, 'stroke-width': w + 8 }, g);
      svg('line', {
        class: f.destroyed ? 'flow-line destroyed' : 'flow-line', x1: sx, y1: sy, x2: ex, y2: ey,
        'stroke-width': w, 'marker-end': f.destroyed ? 'url(#arrow-pink)' : 'url(#arrow-teal)',
      }, g);
      pill(labels, (sx + ex) / 2, (sy + ey) / 2, fmt(f.amount, 1), f.destroyed ? 'flow-pill destroyed' : 'flow-pill', 28);
    });

    S.IMPORT_NODES.forEach((i) => {
      const amt = st.blockade ? sim.params.import_amount : st.imports[i - 1];
      if (amt <= 0.05) return;
      const [cx, cy] = S.POSITIONS[i];
      const sx = Math.min(cx + 360, 2630), ex = cx + 150;
      const g = svg('g', { class: 'fade-in' }, flowLayer);
      svg('line', { class: 'flow-casing', x1: sx, y1: cy, x2: ex, y2: cy, 'stroke-width': 18 }, g);
      if (st.blockade) {
        // Blockaded imports never arrive
        svg('line', { class: 'flow-line destroyed', x1: sx, y1: cy, x2: ex, y2: cy, 'stroke-width': 10, 'marker-end': 'url(#arrow-pink)' }, g);
        pill(labels, (sx + ex) / 2 + 10, cy - 44, `BLOCKED ${fmt(amt, 0)}`, 'flow-pill destroyed', 26);
        return;
      }
      svg('line', { class: 'import-line', x1: sx, y1: cy, x2: ex, y2: cy, 'marker-end': 'url(#arrow-blue)' }, g);
      pill(labels, (sx + ex) / 2 + 10, cy - 44, `+${fmt(amt, 1)}`, 'import-pill', 26);
    });

    // Research icons: open (trefoil), discreet (mask; only with three levels), covert (hooded figure)
    const three = !!sim.params.deep_covert;
    for (let i = 1; i <= N; i++) {
      const [cx, cy] = S.POSITIONS[i];
      const kinds = [];
      if (st.n_open[i - 1] >= 0.5) kinds.push(['open', 'i-open-res', `Open research ${fmt(st.n_open[i - 1], 1)}`]);
      if (st.n_covert[i - 1] >= 0.5) {
        kinds.push(three ? ['discreet', 'i-discreet-res', `Discreet research ${fmt(st.n_covert[i - 1], 1)}`]
          : ['covert', 'i-covert-res', `Covert research ${fmt(st.n_covert[i - 1], 1)}`]);
      }
      if (st.n_deep && st.n_deep[i - 1] >= 0.5) kinds.push(['covert', 'i-covert-res', `Covert research (no heat) ${fmt(st.n_deep[i - 1], 1)}`]);
      kinds.forEach(([cls, icon, tip], k) => {
        const x = cx - 122 + k * 98, y = cy + 112;
        const g = svg('g', { class: `res-badge ${cls} fade-in` }, labels);
        svg('title', {}, g).textContent = tip;
        svg('circle', { cx: x, cy: y, r: 44 }, g);
        svg('use', { href: `#${icon}`, x: x - 32, y: y - 32, width: 64, height: 64 }, g);
      });
    }
    $('lg-discreet').hidden = !three;
    $('lg-covert-name').textContent = three ? 'Covert research (no heat)' : 'Covert research';

    // A blockade parks a destroyer off each port
    if (st.blockade) BLOCKADE_SHIPS.forEach(([x, y, delay]) => destroyer(labels, x, y, delay));

    // Inspection reticles + badges
    for (let i = 1; i <= N; i++) {
      if (!(st.inspections[i - 1] > 0)) continue;
      const [cx, cy] = S.POSITIONS[i];
      const g = svg('g', { class: 'insp fade-in' }, labels);
      svg('circle', { class: 'pulse', cx, cy, r: 126 }, g);
      svg('circle', { class: 'reticle', cx, cy, r: 126 }, g);
      [[0, -1], [0, 1], [-1, 0], [1, 0]].forEach(([dx, dy]) => {
        svg('line', { class: 'tick', x1: cx + dx * 112, y1: cy + dy * 112, x2: cx + dx * 146, y2: cy + dy * 146 }, g);
      });
      const loss = st.losses[i - 1];
      badge(labels, cx, cy - 176, loss > 0.05 ? `INSPECTED  −${fmt(loss, 1)}` : 'INSPECTED');
    }

    // Strike markers
    const sk = st.strike;
    if (sk && sk.kind === 'facility') {
      const [cx, cy] = S.POSITIONS[sk.id];
      const g = svg('g', { class: 'strike fade-in' }, labels);
      svg('circle', { class: 'blast', cx, cy, r: 132 }, g);
      [[-1, -1], [1, 1], [-1, 1], [1, -1]].forEach(([dx, dy]) => {
        svg('line', { class: 'x', x1: cx + dx * 40, y1: cy + dy * 40, x2: cx + dx * 150, y2: cy + dy * 150 }, g);
      });
      badge(labels, cx, cy - 176, `STRUCK  −${fmt(sk.destroyed, 1)}`, 'strike-badge');
    } else if (sk && sk.kind === 'route') {
      const [x1, y1] = S.POSITIONS[sk.u];
      const [x2, y2] = S.POSITIONS[sk.v];
      const g = svg('g', { class: 'strike fade-in' }, flowLayer);
      svg('line', { class: 'route-hit', x1, y1, x2, y2 }, g);
      const mx = (x1 + x2) / 2, my = (y1 + y2) / 2;
      [[-1, -1], [1, 1], [-1, 1], [1, -1]].forEach(([dx, dy]) => {
        svg('line', { class: 'x', x1: mx, y1: my, x2: mx + dx * 60, y2: my + dy * 60 }, g);
      });
      badge(labels, mx, my - 90, `ROUTE STRUCK  −${fmt(sk.destroyed, 1)}`, 'strike-badge');
    }
  }

  // Open water off ports 1, 2 and 3 (map pixels), with staggered bobbing so the ships don't move in step
  const BLOCKADE_SHIPS = [[2470, 470, 0], [2450, 990, -1.3], [2505, 1225, -2.4]];

  // A grey destroyer bobbing on the swell: the outer group places it, the inner one rocks
  function destroyer(parent, x, y, delay) {
    const place = svg('g', { class: 'fade-in', transform: `translate(${x} ${y}) scale(0.85)` }, parent);
    svg('ellipse', { class: 'ship-wake', cx: 0, cy: 14, rx: 150, ry: 12, style: `animation-delay:${delay}s` }, place);
    const ship = svg('g', { class: 'destroyer', style: `animation-delay:${delay}s` }, place);
    svg('path', { class: 'ship-hull', d: 'M-135 -16 L128 -16 L112 12 L-112 12 Z' }, ship);
    svg('path', { class: 'ship-stripe', d: 'M-128 -6 L124 -6 L121 0 L-121 0 Z' }, ship);
    svg('rect', { class: 'ship-deck', x: -40, y: -46, width: 84, height: 30, rx: 3 }, ship);
    svg('rect', { class: 'ship-deck', x: -18, y: -68, width: 40, height: 24, rx: 3 }, ship);
    svg('rect', { class: 'ship-window', x: -12, y: -62, width: 28, height: 6, rx: 2 }, ship);
    svg('rect', { class: 'ship-deck', x: 52, y: -40, width: 18, height: 24, rx: 2 }, ship);
    svg('line', { class: 'ship-mast', x1: 4, y1: -68, x2: 4, y2: -108 }, ship);
    svg('line', { class: 'ship-mast', x1: -10, y1: -94, x2: 18, y2: -94 }, ship);
    svg('path', { class: 'ship-flag', d: 'M4 -108 L30 -102 L4 -96 Z' }, ship);
    // Gun turrets fore and aft
    svg('rect', { class: 'ship-deck', x: -92, y: -28, width: 28, height: 12, rx: 4 }, ship);
    svg('line', { class: 'ship-gun', x1: -92, y1: -24, x2: -124, y2: -30 }, ship);
    svg('rect', { class: 'ship-deck', x: 80, y: -28, width: 28, height: 12, rx: 4 }, ship);
    svg('line', { class: 'ship-gun', x1: 108, y1: -24, x2: 136, y2: -30 }, ship);
  }

  const typeName = (t) => (t === 'H' ? 'high' : 'low');
  // Deployment has a single A (no types): ϕ = phi_high, known to B
  const singleA = () => document.body.classList.contains('deploy');

  function isStruck(st, i) {
    return !!st.strike && st.strike.kind === 'facility' && st.strike.id === i;
  }
  function strikeName(sk) {
    return sk.kind === 'facility' ? `Facility ${sk.id}` : `route ${sk.u}–${sk.v}`;
  }

  function pill(parent, x, y, text, cls, fs) {
    const g = svg('g', { class: `${cls} fade-in` }, parent);
    const w = text.length * fs * 0.62 + 28, h = fs + 18;
    svg('rect', { x: x - w / 2, y: y - h / 2, width: w, height: h, rx: h / 2 }, g);
    const t = svg('text', { x, y: y + fs * 0.36 }, g);
    t.textContent = text;
  }
  function badge(parent, x, y, text, cls = '') {
    const g = svg('g', { class: `badge-svg fade-in ${cls}` }, parent);
    const w = text.length * 16 + 40, h = 46;
    svg('rect', { x: x - w / 2, y: y - h / 2, width: w, height: h, rx: 8 }, g);
    const t = svg('text', { x, y: y + 9 }, g);
    t.textContent = text;
  }

  // ---------- side panels ----------
  function listNodes(arr, dp = 0, min = 0.1) {
    const items = [];
    arr.forEach((v, i) => { if (v > min) items.push(`F${i + 1} ${fmt(v, dp)}`); });
    return items.length ? items.join(' · ') : '—';
  }

  function renderActions(st) {
    const badges = $('insp-badges');
    const b = $('b-actions');
    if (st.round === 0) {
      badges.innerHTML = '<span class="empty">No inspections yet. Press Step to solve round 1.</span>';
      b.innerHTML = '<dt>Status</dt><dd>Initial stockpile placed. Round 1 is solved when you step forward.</dd>';
      return;
    }
    const ids = [];
    st.inspections.forEach((v, i) => { if (v > 0) ids.push(i + 1); });
    const ev = st.a_eval;
    if (st.blockade) {
      badges.innerHTML = `<span class="badge badge-strike"><svg class="ic" aria-hidden="true"><use href="#i-bolt"/></svg>Blockade · ${fmt(st.blocked, 0)} units of imports stopped</span>`;
    } else if (st.strike) {
      badges.innerHTML = `<span class="badge badge-strike"><svg class="ic" aria-hidden="true"><use href="#i-bolt"/></svg>Strike on ${strikeName(st.strike)} · ${st.strike.destroyed > 0.05 ? `−${fmt(st.strike.destroyed, 1)} destroyed` : 'nothing there'}</span>`;
    } else {
      badges.innerHTML = ids.map((i) =>
        `<span class="badge"><svg class="ic" aria-hidden="true"><use href="#i-target"/></svg>Facility ${i} · ${st.losses[i - 1] > 0.05 ? `−${fmt(st.losses[i - 1], 1)} seized` : 'nothing seized'}</span>`).join('');
    }
    if (ev && ev.policy && ev.policy !== 'heat') {
      const kp = ev.kind_probs, pct = (x) => `${fmt(x * 100, 0)}%`;
      const extra = ev.policy === 'doctrine_game' && ev.policy_info
        ? ` This game A committed to <b>always ${ev.policy_info.doctrine === 'inspect' ? 'inspecting' : 'striking'}</b>.` : '';
      const sched = ev.scheduled ? ` (this stage of the policy-iteration schedule)` : '';
      badges.innerHTML += `<p class="a-why">A plays <b>${(POLICY_TEXT[ev.policy] || POLICY_TEXT.heat).name}</b>${sched}.${extra} ` +
        `Odds: inspect ${pct(kp.inspect)} · strike ${pct(kp.facility)} · blockade ${pct(kp.blockade)}; this exact pick ${pct(ev.choice_prob)}. ` +
        (sim.params.b_learns ? 'B predicts A with the heat rule mixed with the anticipating action, weighted by how much it suspects anticipation.</p>' : `B still predicts A with the report’s heat rule.</p>`);
    } else if (ev) {
      const kp = ev.kind_probs, pct = (x) => `${fmt(x * 100, 0)}%`;
      if (st.intel) {
        badges.innerHTML += `<p class="a-why">A has intelligence <b>${fmt(st.intel.w, 2)}</b>: its estimate is ${fmt(st.intel.w * 100, 0)}% the true stock and ${fmt(100 - st.intel.w * 100, 0)}% its heat estimate. ` +
          `Odds: inspect ${pct(kp.inspect)} · strike ${pct(kp.facility)} · blockade ${pct(kp.blockade)}; this exact pick ${pct(ev.choice_prob)}</p>`;
      } else badges.innerHTML += `<p class="a-why">${singleA() ? `A trusts heat with confidence ϕ ${fmt(ev.phi, 2)}.` : `A is the <b>${typeName(st.a_type)}</b> type (ϕ ${fmt(ev.phi, 2)}).`} Confidence-weighted, A expected ${fmt(ev.inspect, 1)} from its best inspection` +
        (ev.best_strike ? `, ${fmt(ev.best_strike.value, 1)} from striking ${strikeName(ev.best_strike)}` : '') +
        `, and a certain ${fmt(sim.params.import_amount * S.IMPORT_NODES.length, 1)} from a blockade. ` +
        `Odds: inspect ${pct(kp.inspect)} · strike ${pct(kp.facility)} · blockade ${pct(kp.blockade)}; this exact pick ${pct(ev.choice_prob)}</p>`;
    }
    if (ev && ev.policy_info && ev.policy_info.rollout) {
      const sc = ev.policy_info.rollout.slice().sort((x, y) => x.score - y.score);
      const nm = (a) => (a.kind === 'inspect' ? `Inspect ${a.set.map((i) => `F${i + 1}`).join(', ')}` : a.kind === 'facility' ? `Strike F${a.id}` : 'Blockade');
      badges.innerHTML += `<p class="a-why">Rollout scored each candidate by playing the rest of the game ${sim.params.rollout_k || 3} times (1000 × breakout + B’s final progress; lower is better for A): ` +
        sc.map((x, k) => `${k === 0 ? '<b>' : ''}${nm(x.action)} ${fmt(x.score, 0)}${k === 0 ? '</b>' : ''}`).join(' · ') + '.</p>';
    }
    if (ev && ev.llm && ev.llm.a) {
      badges.innerHTML += `<p class="a-why"><b>LLM (Country A):</b> ${ev.llm.a.valid ? '' : 'its answer was not a legal action, so A used its own policy. '}${ev.llm.a.reasoning}</p>`;
    }
    const flows = st.flows.length ? st.flows.map((f) => `${f.from}→${f.to} ${fmt(f.amount, 1)}`).join(' · ') : '—';
    const po = st.posture, p = sim.params;
    const mood = po.need <= 0 ? 'Broken out' : po.on_schedule >= 1 ? 'On schedule' : po.on_schedule <= 0 ? 'Desperate' : 'Pressing';
    const bl = st.belief, pct = (x) => `${fmt(x * 100, 0)}%`;
    const iw = st.intel && st.intel.belief;
    const wTxt = (arr) => S.INTEL_TYPES.map((w, k) => `${fmt(w, 2)}: ${pct(arr[k])}`).join(' · ');
    const beliefText = iw ? (p.b_belief === 'known' ? `Told A’s intelligence is ${fmt(st.intel.w, 2)}`
      : p.b_belief === 'prior' ? `Stays at the prior (${wTxt(iw.before)})`
      : `Pr(level) ${wTxt(iw.before)} → ${wTxt(iw.after)}`)
      : p.b_belief === 'known' ? (singleA() ? 'Knows A’s policy (one A, no types)' : `Told A is ${typeName(st.a_type)}`)
      : p.b_belief === 'prior' ? `Pr(high) stays ${pct(bl.q)}`
      : `Pr(high) ${pct(bl.q)} → ${pct(bl.q_next)} after seeing A’s action (likelihood low ${pct(bl.like_low)} · high ${pct(bl.like_high)})`;
    const llmB = ev && ev.llm && ev.llm.b;
    b.innerHTML = `${llmB ? `
      <dt>LLM</dt><dd>${llmB.reasoning}${llmB.notes.length ? ` <span class="muted">(fixed: ${llmB.notes.join('; ')})</span>` : ''}</dd>` : ''}
      <dt>Belief</dt><dd>${beliefText}</dd>${st.ant_belief ? `<dt>Suspects anticipation</dt><dd>Pr(A anticipates B) ${fmt(100 * st.ant_belief.r, 0)}% → ${fmt(100 * st.ant_belief.r_next, 0)}% after seeing A’s action</dd>` : ''}
      <dt>Posture</dt><dd>${mood} · threats weighted ×${fmt(po.gamma, 2)} · needs ${fmt(po.need, 0)} in ${po.rounds_left} round${po.rounds_left === 1 ? '' : 's'} (${fmt(po.required_pace, 0)}/round, ${fmt(po.urgency * 100, 0)}% of top pace)</dd>
      <dt>Imports</dt><dd>${listNodes(st.imports, 1, 0.05)}</dd>
      <dt>Open research</dt><dd>${listNodes(st.n_open)}</dd>
      <dt>${lvl2()} research</dt><dd>${listNodes(st.n_covert)}</dd>${sim.params.deep_covert ? `
      <dt>Covert research (no heat)</dt><dd>${listNodes(st.n_deep || [])}</dd>` : ''}
      <dt>Transports</dt><dd>${flows}</dd>`;
  }

  function renderKpis(st) {
    const p = sim.params;
    tweenText($('kpi-progress'), st.cum_progress, 1);
    $('kpi-progress-d').textContent = `+${fmt(st.progress, 1)} this round`;
    tweenText($('kpi-seized'), st.cum_seized + st.cum_destroyed, 1);
    $('kpi-seized-d').textContent = `+${fmt(st.seized + st.destroyed, 1)} this round`;
    tweenText($('kpi-stock'), sum(st.m), 0);
    $('kpi-stock-d').textContent = st.round === 0 ? 'initial placement' : 'at start of round';
    const pct = Math.min(100, (st.cum_progress / p.breakout_goal) * 100);
    $('donut-bar').setAttribute('stroke-dasharray', `${pct.toFixed(2)} 100`);
    tweenText($('donut-value'), pct, 1, '%');
    $('donut-goal').textContent = `of ${fmt(p.breakout_goal, 0)} progress goal`;
  }

  function renderRanking(st) {
    const ol = $('ranking');
    const order = st.m.map((m, i) => [m, i + 1]).sort((a, b) => b[0] - a[0] || a[1] - b[1]);
    const max = Math.max(1, order[0][0]);
    // Reuse buttons keyed by facility so bar widths animate
    if (!ol.children.length) {
      for (let i = 1; i <= N; i++) {
        const li = document.createElement('li');
        li.innerHTML = `<button type="button" data-id="${i}"><span class="rk-name">F${i}</span><span class="rk-bar"><i></i></span><span class="rk-val"></span></button>`;
        li.querySelector('button').addEventListener('click', () => select(i));
        ol.appendChild(li);
      }
    }
    const byId = {};
    [...ol.children].forEach((li) => { byId[li.firstChild.dataset.id] = li; });
    order.forEach(([m, id]) => {
      const li = byId[id];
      ol.appendChild(li);
      const btn = li.firstChild;
      const insp = st.inspections[id - 1] > 0;
      const hit = isStruck(st, id);
      btn.querySelector('i').style.width = `${(m / max) * 100}%`;
      btn.querySelector('i').classList.toggle('insp', insp || hit);
      btn.querySelector('.rk-val').textContent = fmt(m, 0);
      btn.classList.toggle('selected', id === selected);
      btn.setAttribute('aria-label', `Facility ${id}: ${fmt(m, 1)} units${insp ? ', inspected' : ''}${hit ? ', struck' : ''}`);
    });
  }

  function renderDetail(st) {
    const i = selected - 1;
    $('detail-id').textContent = selected;
    const next = Math.max(0, st.m[i] - st.outflows[i] + st.inflows[i] - st.losses[i]) + st.imports[i];
    const insp = st.inspections[i] > 0;
    const rows = [
      ['Start stockpile', fmt(st.m[i], 1), ''],
      ['Open research', fmt(st.n_open[i], 1), 'blue'],
      [`${lvl2()} research`, fmt(st.n_covert[i], 1), 'blue'],
      ...(sim.params.deep_covert ? [['Covert research (no heat)', fmt((st.n_deep || [])[i] || 0, 1), 'blue']] : []),
      ['Idle', fmt(st.s_idle[i], 1), ''],
      ['Transport in / out', `+${fmt(st.inflows[i], 1)} / −${fmt(st.outflows[i], 1)}`, ''],
      ['Imports arriving', st.imports[i] > 0.05 ? `+${fmt(st.imports[i], 1)}` : '—', st.imports[i] > 0.05 ? 'pos' : ''],
      ['Heat', fmt(st.h[i], 1), ''],
      ['B\'s inspection risk', st.round === 0 ? '—' : `${fmt(st.pi_est[i] * 100, 0)}%`, ''],
      ['B\'s strike risk', st.round === 0 ? '—' : `${fmt(st.strike_est[i] * 100, 0)}%`, ''],
      ['Country A', isStruck(st, selected) ? 'Struck' : insp ? 'Inspected' : '—', isStruck(st, selected) || insp ? 'neg' : ''],
      [isStruck(st, selected) ? 'Destroyed' : 'Seized', fmt(st.losses[i], 1), st.losses[i] > 0.05 ? 'neg' : ''],
      ['Progress added', fmt(st.node_progress[i], 1), 'blue'],
      ['Next stockpile', st.round === 0 ? '—' : fmt(next, 1), 'pos'],
    ];
    $('detail').innerHTML = rows.map(([k, v, c]) => `<dt>${k}</dt><dd class="${c}">${v}</dd>`).join('');
  }

  function renderTable(st) {
    $('table-title').textContent = st.round === 0 ? 'Round 0 per-facility breakdown · initial setup' : `Round ${st.round} per-facility breakdown`;
    const rows = [];
    for (let i = 0; i < N; i++) {
      const insp = st.inspections[i] > 0;
      const hit = isStruck(st, i + 1);
      const net = st.inflows[i] - st.outflows[i];
      const intercepted = (insp && st.n_open[i] > 0.1) || (hit && st.n_open[i] + st.n_covert[i] > 0.1);
      const cls = [insp || hit ? 'inspected' : '', i + 1 === selected ? 'selected' : ''].join(' ');
      rows.push(`<tr class="${cls}" data-id="${i + 1}">
        <td class="fac-name">Facility ${i + 1}</td>
        <td class="num">${fmt(st.m[i], 1)}</td>
        <td class="num ${st.imports[i] > 0.05 ? 'c-teal' : 'c-dim'}">${st.imports[i] > 0.05 ? '+' + fmt(st.imports[i], 1) : '—'}</td>
        <td class="num">${fmt(st.n_open[i], 1)}</td>
        <td class="num">${fmt(st.n_covert[i] + ((st.n_deep || [])[i] || 0), 1)}</td>
        <td class="num">${fmt(st.s_idle[i], 1)}</td>
        <td class="num ${Math.abs(net) > 0.05 ? 'c-teal' : 'c-dim'}">${net > 0.05 ? '+' : ''}${fmt(net, 1)}</td>
        <td class="num">${fmt(st.h[i], 1)}</td>
        <td class="num">${st.round === 0 ? '—' : fmt(st.pi_est[i] * 100, 0) + '%'}</td>
        <td>${hit ? '<span class="yes">Struck</span>' : insp ? '<span class="yes">Inspected</span>' : '<span class="no">—</span>'}</td>
        <td class="num ${st.losses[i] > 0.05 ? 'c-pink' : 'c-dim'}">${fmt(st.losses[i], 1)}</td>
        <td class="num c-blue">${fmt(st.node_progress[i], 1)}${intercepted ? ' <span class="c-pink">(intercepted)</span>' : ''}</td>
      </tr>`);
    }
    $('table-body').innerHTML = rows.join('');
  }

  // ---------- charts ----------
  function renderChart(id, series, colors, labelFn) {
    const el = $(id);
    el.replaceChildren();
    const W = 520, H = 180, L = 34, R = 8, T = 10, B = 22;
    const R_ = maxRound();
    const solved = sim.history.slice(1);
    const totals = solved.map((st) => series.reduce((s, f) => s + f(st), 0));
    const rawMax = Math.max(1, ...totals);
    const mag = Math.pow(10, Math.floor(Math.log10(rawMax)));
    const yMax = Math.ceil(rawMax / mag / (rawMax / mag > 5 ? 2 : 1)) * mag * (rawMax / mag > 5 ? 2 : 1);
    const y = (v) => T + (H - T - B) * (1 - v / yMax);
    const band = (W - L - R) / R_;
    const bw = Math.max(3, band * 0.58);

    const grid = svg('g', { class: 'grid' }, el);
    const axis = svg('g', { class: 'axis' }, el);
    for (let k = 0; k <= 4; k++) {
      const v = (yMax / 4) * k;
      svg('line', { x1: L, x2: W - R, y1: y(v), y2: y(v) }, grid);
      const t = svg('text', { x: L - 6, y: y(v) + 3, 'text-anchor': 'end' }, axis);
      t.textContent = v >= 100 ? Math.round(v) : +v.toFixed(1);
    }
    const labelEvery = R_ > 24 ? 5 : R_ > 12 ? 2 : 1;
    for (let r = 1; r <= R_; r++) {
      const x0 = L + band * (r - 1);
      const st = sim.history[r];
      const g = svg('g', { class: 'bar-col' + (r === view ? ' current' : '') }, el);
      svg('rect', { class: 'hover-bg', x: x0, y: T, width: band, height: H - T - B }, g);
      if (st) {
        let acc = 0;
        series.forEach((f, si) => {
          const v = f(st);
          if (v <= 0) return;
          svg('rect', { x: x0 + (band - bw) / 2, y: y(acc + v), width: bw, height: Math.max(0, y(acc) - y(acc + v)), fill: colors[si], rx: 1.5 }, g);
          acc += v;
        });
        g.setAttribute('tabindex', '0');
        g.setAttribute('role', 'button');
        g.setAttribute('aria-label', `Round ${r}: ${labelFn(st).replace(/<[^>]+>/g, ' ')}`);
        const show = (e) => showTip(e, `<b>Round ${r}</b>${labelFn(st)}`, g);
        g.addEventListener('mouseenter', show);
        g.addEventListener('mousemove', show);
        g.addEventListener('focus', show);
        g.addEventListener('mouseleave', hideTip);
        g.addEventListener('blur', hideTip);
        g.addEventListener('click', () => { stopPlay(); goTo(r); });
        g.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); stopPlay(); goTo(r); } });
      } else {
        svg('rect', { class: 'placeholder', x: x0 + (band - bw) / 2, y: y(0) - 8, width: bw, height: 8 }, g);
      }
      if (r % labelEvery === 0 || r === 1) {
        const t = svg('text', { x: x0 + band / 2, y: H - 6, 'text-anchor': 'middle' }, axis);
        t.textContent = r;
      }
    }
  }
  function showTip(e, html, target) {
    const tip = $('chart-tip');
    tip.innerHTML = html;
    tip.hidden = false;
    let x, yy;
    if (e.type === 'focus') {
      const r = target.getBoundingClientRect();
      x = r.left + r.width / 2; yy = r.top;
    } else { x = e.clientX; yy = e.clientY; }
    const tw = tip.offsetWidth;
    tip.style.left = Math.min(window.innerWidth - tw - 8, Math.max(8, x - tw / 2)) + 'px';
    tip.style.top = (yy - tip.offsetHeight - 12) + 'px';
  }
  function hideTip() { $('chart-tip').hidden = true; }

  function renderCharts() {
    const openP = (st) => sum(st.prog_open);
    const covP = (st) => sum(st.prog_covert);
    renderChart('chart-progress', [openP, covP], ['var(--blue)', 'var(--blue-pale)'],
      (st) => `Open ${fmt(openP(st), 1)}<br>${sim.params.deep_covert ? 'Discreet + covert' : 'Covert'} ${fmt(covP(st), 1)}<br>Total ${fmt(st.progress, 1)}`);
    renderChart('chart-seized', [(st) => st.seized, (st) => st.destroyed, (st) => st.blocked], ['var(--pink)', 'var(--amber)', 'var(--teal)'],
      (st) => `Seized ${fmt(st.seized, 1)}<br>Destroyed ${fmt(st.destroyed, 1)}<br>Imports blocked ${fmt(st.blocked, 1)}${st.strike ? `<br>Strike: ${strikeName(st.strike)}` : ''}`);
  }

  // ---------- render orchestration ----------
  function updateScrubSolved() {
    const pct = (solvedRound() / maxRound()) * 100;
    $('scrub-solved').style.width = `${pct}%`;
    $('solved-count').textContent = solvedRound();
  }

  // ---------- findings paragraphs ----------
  function renderFindings() {
    const p = sim.params, pctf = (x) => `${fmt(100 * x, 0)}%`;
    const hist = sim.history.slice(1, view + 1);
    const pol = POLICY_TEXT[p.a_policy] || POLICY_TEXT.heat;
    const typeTxt = typeLabel(sim);
    let game;
    if (!hist.length) {
      game = `A plays <b>${pol.name}</b> as a ${typeTxt} A, against B’s <b>${p.b_posture.replace('_', '-')}</b> strategy. Step or play the game to see what happens.`;
    } else {
      const last = hist[hist.length - 1];
      const done = view >= lastRound();
      const seized = sum(hist.map((s) => s.seized)), destroyed = sum(hist.map((s) => s.destroyed));
      const blocked = sum(hist.map((s) => s.blocked));
      const nIns = hist.filter((s) => !s.blockade && !s.strike).length;
      const nStr = hist.filter((s) => s.strike).length, nBlk = hist.filter((s) => s.blockade).length;
      const parts = [];
      if (sim.end_round && view >= sim.end_round) parts.push(`<b>B broke out in round ${sim.end_round}</b> of ${maxRound()}.`);
      else if (done) parts.push(`<b>A held B to ${fmt(last.cum_progress, 0)} progress</b>, short of the ${fmt(p.breakout_goal, 0)} it needed.`);
      else parts.push(`After ${view} round${view === 1 ? '' : 's'}, B has ${fmt(last.cum_progress, 0)} progress (${pctf(last.cum_progress / p.breakout_goal)} of the goal).`);
      parts.push(`A (${typeTxt}, playing ${pol.name}) inspected in ${nIns} round${nIns === 1 ? '' : 's'}, struck in ${nStr} and blockaded in ${nBlk}, ` +
        `removing ${fmt(seized + destroyed, 0)} units (${fmt(seized, 0)} seized, ${fmt(destroyed, 0)} destroyed) and stopping ${fmt(blocked, 0)} units of imports.`);
      // Did B move stock out of the hottest facility just before A inspected it?
      let hotInsp = 0, shipped = 0, stockThere = 0;
      hist.forEach((s) => {
        if (s.blockade || s.strike) return;
        const H = Math.max(...s.h);
        if (H <= 0) return;
        const i = s.h.indexOf(H);
        if (!s.inspections[i] || s.m[i] <= 1) return;
        hotInsp++;
        stockThere += s.m[i];
        shipped += Math.max(0, s.m[i] - s.n_open[i] - s.n_covert[i] - (s.n_deep ? s.n_deep[i] : 0) - s.s_idle[i]);
      });
      if (hotInsp) {
        parts.push(`In the ${hotInsp} round${hotInsp === 1 ? '' : 's'} A inspected the hottest facility, B had already shipped out ` +
          `<b>${pctf(shipped / stockThere)}</b> of the stock there.`);
      }
      // Where is B's stock? Ports are facilities 1-3
      const mNow = view < sim.history.length - 1 ? sim.history[view + 1].m : sim.curr_m;
      const portShare = sum(S.IMPORT_NODES.map((i) => mNow[i - 1])) / Math.max(1e-9, sum(mNow));
      const remoteShare = sum(S.REMOTE_NODES.map((i) => mNow[i - 1])) / Math.max(1e-9, sum(mNow));
      const spreadOn = [p.site_cap > 0 ? `a research cap of ${fmt(p.site_cap, 0)} per facility` : '',
        p.inland_hardening > 0 ? `inland sites hardened by ${pctf(p.inland_hardening)}` : '',
        p.remote_heat < 1 ? `facilities 7–10 giving off ${pctf(p.remote_heat)} of normal heat` : '',
        p.remote_access ? 'inspections of 7–10 using two of three slots' : '',
        p.inland_labs ? 'labs inland only' : ''].filter(Boolean);
      parts.push(`<b>${pctf(portShare)}</b> of B’s stock now sits at the three ports and <b>${pctf(remoteShare)}</b> behind the mountain (7–10)` +
        (spreadOn.length ? ` (with ${spreadOn.join(' and ')}; in the report’s setting about 64% is at the ports and 10% behind the mountain by round 10).`
          : '. Ports get the imports and B’s LP feeds research from them, so stock drifts to the coast; the “Spreading B’s stock” settings counter this.'));
      if (p.b_belief === 'bayes' && sim.beliefW) {
        const k = sim.intelK;
        const trueB = (s) => s.intel.belief.after[k];
        const r95 = hist.findIndex((s) => trueB(s) >= 0.95);
        const topK = sim.beliefW.indexOf(Math.max(...sim.beliefW));
        parts.push(`B’s belief in A’s true intelligence level (${fmt(S.INTEL_TYPES[k], 2)}) went from 20% to ${fmt(Math.floor(100 * trueB(last)), 0)}%` +
          (r95 >= 0 ? `; it was 95% sure after round ${hist[r95].round}.` : `; B’s best guess now is ${fmt(S.INTEL_TYPES[topK], 2)}.`));
      } else if (p.b_belief === 'bayes' && p.a_policy === 'heat') {
        const truth = (q) => (sim.type === 'H' ? q : 1 - q);
        const k = hist.findIndex((s) => truth(s.belief.q_next) >= 0.95);
        parts.push(`B’s belief that A is the high type went from ${pctf(hist[0].belief.q)} to ${fmt(Math.floor(100 * last.belief.q_next), 0)}%` +
          (k >= 0 ? `; it was 95% sure of the true type after round ${hist[k].round}.` : '; it is not yet 95% sure of the true type.'));
      }
      game = parts.join(' ');
    }
    $('findings-game').innerHTML = game;

    const F = window.BREAKOUT_FINDINGS;
    const cell = (pol_, pos, t) => F && F.cells[`${pol_}|${pos}|${t}`];
    const L = cell(p.a_policy, p.b_posture, 'L'), Hh = cell(p.a_policy, p.b_posture, 'H');
    const base = cell('heat', 'baseline', 'L'), baseH = cell('heat', 'baseline', 'H');
    const modelChanged = PARAM_DEFS.some((d) => p[d.key] !== MODEL_DEFAULTS[d.key]) || p.b_belief !== 'bayes';
    let batch = pol.long;
    if (L && Hh) {
      batch += ` Across ${F.seeds[1] - F.seeds[0] + 1} seeds with this A policy and B strategy, B breaks out in <b>${L.breakouts}%</b> of games against a Low-type A ` +
        `and <b>${Hh.breakouts}%</b> against a High-type A`;
      batch += (p.a_policy === 'heat' && p.b_posture === 'baseline') ? ' (the Workshop 1 report’s setting).'
        : ` (report’s heat rule against the baseline B: ${base.breakouts}% and ${baseH.breakouts}%).`;
      if (modelChanged) batch += ' These batch numbers use the default model parameters, so they may not match the settings you have changed.';
    }
    if (p.inland_labs) {
      batch += ' <b>Labs inland only</b> (inland-labs branch, 100 seeds per type): over rounds 11–20, 68% of B’s stock is at facilities 4–10, vs 24% in the report, so the inland map stays in play. ' +
        'B is much weaker at budget 80 (6/0 breakouts per 100 against Low/High) because every unit must make a trip inland and the labs are where A looks; budget 120 gives 53/42 with 77% of the stock inland.';
    }
    if (p.type_model === 'intel') {
      batch += ' <b>Intelligence-quality types</b> (intel-types branch): no single action reveals A’s level, because every level gives every action some probability. B needs 8–12 rounds to be confident, and B that only keeps its prior breaks out less than B that learns, so uncertainty about A’s intelligence deters B.';
    }
    if (p.lookahead) {
      batch += ' <b>Look-ahead B</b> (lookahead-b branch, 100 seeds per type): pricing heat by the attention it draws next round makes B use zero-heat covert research (32% of its research with three levels on, vs 2%), ' +
        'but B breaks out less, not more: 18/1 breakouts per 100 against Low/High, vs 71/54 for the one-round B. At weight 0.25 it is 51/39, and counting only strikes gives 43/40. ' +
        'The heat rule’s inspections are already easy to dodge, so hiding from them is not worth the slower research: the report’s one-round B was close to the best a B of this kind can do.';
    }
    if (p.deep_covert) {
      batch += ' <b>Three research levels</b> (three-research-levels branch, 100 seeds per type): B hardly uses zero-heat covert research. At speed 0.15 it is 2% of B’s research and breakouts move from 66/44 to 71/54. ' +
        'B’s round LP prices heat only through heat aversion, which is small next to the progress it gives up (0.15 vs 0.35 for discreet). At speed 0.30 covert is 10% of research; covert takes over only if heat aversion is raised to 1, and then B never breaks out.';
    }
    if (p.remote_access) {
      batch += ' <b>Hard-to-reach sites</b> (quiet-remote-sites branch): on their own they barely move B’s stock (9% at 7–10 at the end, vs 5%; breakouts 69/48), because B already dodges the heat rule’s predictable inspections. ' +
        'They matter in combination with quiet sites: with 25% heat at 7–10 and budget 65, 28% of the stock ends behind the mountain and breakouts are 60/33.';
    }
    if (p.remote_heat < 1) {
      batch += ' <b>Quiet sites behind the mountain</b> (quiet-remote-sites branch, 100 seeds per type): in the report only 5% of B’s stock is at 7–10 when the game ends. ' +
        'If research there gives off 10% of normal heat, that rises to 29%, and with no heat at all to 45%, because A’s heat-based estimate stops pointing there. ' +
        'B gets stronger too (85/69 and 100/96 breakouts per 100 against Low/High at budget 80, vs 66/44); budget 65 with 10% heat gives 48/42, and budget 55 with no heat gives 62/44 while 43% of the stock ends behind the mountain.';
    }
    if (p.site_cap > 0 || p.inland_hardening > 0) {
      batch += ' <b>Spreading B’s stock</b> (spread-materiel branch, 100 seeds per type at budget 80): a cap of 20 cuts the ports’ share of stock at round 10 from 64% to 52% and hardening of 0.5 cuts it to 38%, ' +
        'but both make B much stronger (89/97 and 99/95 breakouts per 100 against Low/High, vs 66/44), because stock that is spread out is harder to hit. ' +
        'A lower budget restores the balance: cap 20 at budget 70 gives 68/46, hardening 0.5 at budget 57 gives 69/40, and both at budget 62 give 84/31.';
    }
    $('findings-batch').innerHTML = batch;
  }

  // ---------- LLM advisor (OpenRouter) ----------
  let llmMoves = {};            // round -> stepSim options chosen by the LLM ({forceIdx, bPosture, llm})
  const LLM_PREFS = ['anthropic/claude-sonnet-5.5', 'anthropic/claude-sonnet-5', 'anthropic/claude-sonnet-4.5',
    'openai/gpt-5-mini', 'google/gemini-2.5-flash'];
  // Which side(s) the LLM plays, from the A policy and B strategy menus
  const llmSide = () => {
    const a = applied && applied.params.a_policy === 'llm', b = applied && applied.params.b_posture === 'llm';
    return a && b ? 'both' : a ? 'A' : b ? 'B' : 'off';
  };
  async function initLLM() {
    const saved = localStorage.getItem('breakout_llm_key');
    if (saved) { $('llm-key').value = saved; $('llm-remember').checked = true; }
    $('llm-model').value = localStorage.getItem('breakout_llm_model') || '';
    const save = () => {
      if ($('llm-remember').checked) localStorage.setItem('breakout_llm_key', $('llm-key').value.trim());
      else localStorage.removeItem('breakout_llm_key');
      localStorage.setItem('breakout_llm_model', $('llm-model').value.trim());
    };
    ['llm-key', 'llm-remember', 'llm-model'].forEach((id) => $(id).addEventListener('change', save));
    try {
      const res = await fetch('https://openrouter.ai/api/v1/models');
      const list = (await res.json()).data || [];
      const ids = new Map(list.map((m) => [m.id, m]));
      $('llm-models').innerHTML = list.map((m) => `<option value="${m.id}">`).join('');
      if (!$('llm-model').value) $('llm-model').value = LLM_PREFS.find((id) => ids.has(id)) || (list[0] && list[0].id) || '';
      const m = ids.get($('llm-model').value);
      if (m && m.pricing) $('llm-model-hint').textContent = `$${(m.pricing.prompt * 1e6).toFixed(2)} / $${(m.pricing.completion * 1e6).toFixed(2)} per million input / output tokens. One round’s question is about 3–5 thousand tokens.`;
    } catch (err) {
      if (!$('llm-model').value) $('llm-model').value = LLM_PREFS[0];
      $('llm-model-hint').textContent = 'Couldn’t load the model list; type an OpenRouter model id.';
    }
  }
  const GAME_RULES = `You are playing a two-player wargame (a course project on inspection games).
Country B secretly moves nuclear materiel around a network of 10 facilities and turns it into research progress; it breaks out if cumulative progress reaches ${'${goal}'} within ${'${rounds}'} rounds. Country A tries to stop it.
Network arcs (materiel moves one arc per round): ${S.EDGES.map(([u, v]) => `${u}-${v}`).join(', ')}. Facilities ${S.IMPORT_NODES.join(', ')} are ports: each receives ${'${imports}'} units of imports per round unless A blockades.
Each round B splits each facility's stock into open research (progress 1 per unit, makes heat, lost to an inspection), covert research (progress ${'${ac}'} per unit, little heat, survives inspection), idle storage and shipments to neighbours. Research is limited to a budget of ${'${budget}'} units per round in total. Research does not use up stock.
Each round A picks ONE action: inspect any 3 facilities (seizes ${'${po}'} of open research, ${'${pk}'} of covert research and ${'${pi}'} of idle stock and arrivals there, and blocks open-research progress there), strike 1 facility (destroys all stock there before any convoy leaves), or blockade the ports (stops that round's imports).
Heat at a facility = ${'${lam}'} x last round's heat + open research + 0.15 x covert research. A cannot see where B's stock is; it sees each facility's heat, B's total stock, and what its own inspections and strikes removed at each facility. B sees everything, including A's past actions, but not A's action this round.
Order within a round: A and B choose at the same time. B's shipments leave and arrive during the round, and A's action lands after that: an inspection hits what stays at the facility plus that round's arrivals there, while a strike hits before any convoy leaves. Heat comes only from research, not from shipments.`;
  function fillRules(p) {
    return GAME_RULES.replace('${goal}', p.breakout_goal).replace('${rounds}', p.rounds).replace('${imports}', p.import_amount)
      .replace('${ac}', p.alpha_covert).replace('${budget}', p.budget).replace('${po}', p.penalty_open)
      .replace('${pk}', p.penalty_covert).replace('${pi}', p.penalty_idle).replace('${lam}', p.cooling_rate);
  }
  function historyText(s, side) {
    const rows = s.history.slice(1).map((st) => {
      const act = st.blockade ? 'blockade' : st.strike ? `strike F${st.strike.id}` : `inspect ${st.inspections.map((v, i) => (v ? `F${i + 1}` : '')).filter(Boolean).join(',')}`;
      const heat = st.h.map((h, i) => `F${i + 1}:${fmt(h, 1)}`).join(' ');
      const stock = side === 'B' ? ` | B's stock at start: ${st.m.map((m, i) => `F${i + 1}:${fmt(m, 0)}`).join(' ')} | B's open research: ${st.n_open.map((x, i) => (x > 0.5 ? `F${i + 1}:${fmt(x, 0)}` : '')).filter(Boolean).join(' ') || 'none'} | covert: ${st.n_covert.map((x, i) => (x > 0.5 ? `F${i + 1}:${fmt(x, 0)}` : '')).filter(Boolean).join(' ') || 'none'}` : '';
      const hit = st.inspections.map((v, i) => (v || (st.strike && st.strike.id === i + 1) ? `F${i + 1}:${fmt(st.losses[i], 1)}` : '')).filter(Boolean).join(' ');
      const own = side === 'A' && st.a_eval.llm && st.a_eval.llm.a ? ` | your notes then: ${st.a_eval.llm.a.notes || st.a_eval.llm.a.reasoning}` : '';
      return `Round ${st.round}: heat at start ${heat} | B's total stock ${fmt(sum(st.m), 0)}${stock} | A played ${act} | removed ${hit ? `(${hit}) ` : ''}total ${fmt(st.seized + st.destroyed, 1)}, imports blocked ${fmt(st.blocked, 0)} | B progress this round ${fmt(st.progress, 1)}${own}`;
    });
    return rows.length ? rows.join('\n') : '(no rounds played yet)';
  }
  async function askLLM(system, user) {
    const key = $('llm-key').value.trim();
    if (!key) throw new Error('enter an OpenRouter API key first');
    const res = await fetch('https://openrouter.ai/api/v1/chat/completions', {
      method: 'POST',
      headers: { Authorization: `Bearer ${key}`, 'Content-Type': 'application/json', 'X-Title': 'Breakout Analysis' },
      body: JSON.stringify({ model: $('llm-model').value.trim(), messages: [{ role: 'system', content: system }, { role: 'user', content: user }] }),
    });
    const data = await res.json();
    if (!res.ok || data.error) throw new Error((data.error && data.error.message) || `HTTP ${res.status}`);
    const text = data.choices[0].message.content || '';
    const j = text.match(/\{[\s\S]*\}/);
    if (!j) throw new Error('the model did not answer in JSON');
    return JSON.parse(j[0]);
  }
  async function llmMove(s, side) {
    const p = s.params, t = s.history.length;
    const rules = fillRules(p);
    const M = sum(s.curr_m);
    const common = `Round ${t} of ${p.rounds} is next. B's cumulative progress so far: ${fmt(s.cum_p, 1)} of ${p.breakout_goal}.\nCurrent heat: ${s.curr_h.map((h, i) => `F${i + 1}:${fmt(h, 1)}`).join(' ')}. B's total stock: ${fmt(M, 0)}.`;
    const move = { llm: {} };
    if (side === 'A' || side === 'both') {
      const ans = await askLLM(`${rules}\nYou play Country A. Your answer is carried out as this round's action. Answer with only a JSON object: {"action": "inspect" | "strike" | "blockade", "facilities": [three facility numbers, for inspect], "facility": number (for strike), "reasoning": "two or three sentences on this move", "notes": "what you have learned so far about how B behaves; you will see these notes again next round"}. Use what your past actions actually removed, facility by facility, to test your ideas about B.`,
        `History:\n${historyText(s, 'A')}\n\n${common}\nWhat should A do this round?`);
      const actions = S.listActions(s);
      let idx = -1;
      if (ans.action === 'inspect' && Array.isArray(ans.facilities)) {
        const key = ans.facilities.map((x) => +x - 1).sort((a, b) => a - b).join(',');
        idx = actions.findIndex((a) => a.kind === 'inspect' && a.set.join(',') === key);
      } else if (ans.action === 'strike') idx = actions.findIndex((a) => a.kind === 'facility' && a.id === +ans.facility);
      else if (ans.action === 'blockade') idx = actions.findIndex((a) => a.kind === 'blockade');
      move.llm.a = { reasoning: ans.reasoning || '', notes: ans.notes || '', valid: idx >= 0, raw: ans };
      if (idx >= 0) move.forceIdx = idx;
    }
    if (side === 'B' || side === 'both') {
      const nb = Array.from({ length: S.N }, (_, i) => `F${i + 1}: ${S.NEIGHBORS[i + 1].map((j) => `F${j}`).join(', ')}`).join('; ');
      const levels = p.deep_covert ? `"open", "covert" (the discreet level: progress ${p.alpha_covert}, 15% heat) and "deep_covert" (progress ${p.alpha_deep}, no heat, seized at ${p.penalty_deep})` : '"open" and "covert"';
      const ans = await askLLM(`${rules}
You play Country B. Decide this round's allocation yourself: how much of each facility's stock goes to ${levels} research, and what to ship to neighbouring facilities (shipments arrive this round; a strike on the sending facility destroys them before they leave). Anything not used stays idle. Total research across all facilities must be at most ${p.budget}${p.inland_labs ? `; no research at the ports ${S.IMPORT_NODES.join(', ')}` : ''}. Neighbours: ${nb}.
Answer with only a JSON object: {"research": [{"facility": n, "open": x, "covert": y${p.deep_covert ? ', "deep_covert": z' : ''}}], "ships": [{"from": u, "to": w, "amount": x}], "reasoning": "two or three sentences"}.`,
        `History (what you saw and did):\n${historyText(s, 'B')}\n\n${common}\nYour stock now: ${s.curr_m.map((m, i) => `F${i + 1}:${fmt(m, 1)}`).join(' ')}. You need ${fmt(Math.max(0, p.breakout_goal - s.cum_p), 0)} more progress in ${p.rounds - t + 1} rounds. Choose this round's allocation.`);
      const conv = S.allocToResult(s, ans);
      move.bResult = conv.result;
      move.llm.b = { reasoning: ans.reasoning || '', notes: conv.notes, raw: ans };
    }
    return move;
  }
  // Every LLM move this game, oldest first, with what it removed, so you can watch A learn
  function renderLLMLog(upTo) {
    const rows = [];
    for (let r = 1; r <= upTo; r++) {
      if (!llmMoves[r]) continue;
      const st = sim && sim.history[r];
      const got = st ? ` <span class="muted">→ removed ${fmt(st.seized + st.destroyed, 1)}</span>` : '';
      rows.push(`<p class="llm-move">Round ${r}: ${llmMoveText(llmMoves[r])}${got}</p>`);
    }
    $('llm-out').innerHTML = rows.join('');
  }
  function llmMoveText(m) {
    const parts = [];
    if (m.llm.a) {
      const r = m.llm.a.raw;
      const act = r.action === 'inspect' ? `Inspect ${(r.facilities || []).map((x) => `F${x}`).join(', ')}` : r.action === 'strike' ? `Strike F${r.facility}` : 'Blockade the ports';
      parts.push(`<b>Country A:</b> ${act}${m.llm.a.valid ? '' : ' (not a legal action, so A falls back to its policy)'}. ${m.llm.a.reasoning}${m.llm.a.notes ? ` <span class="muted">Notes: ${m.llm.a.notes}</span>` : ''}`);
    }
    if (m.llm.b) parts.push(`<b>Country B:</b> ${m.llm.b.reasoning}${m.llm.b.notes.length ? ` (fixed: ${m.llm.b.notes.join('; ')})` : ''}`);
    return parts.join('\n');
  }

  // ---------- LLM tournament: whole games, LLM vs fixed strategies ----------
  const TOUR_MATCHUPS = [
    { a: 'llm', b: 'baseline', name: 'LLM A vs baseline LP B' },
    { a: 'llm', b: 'lookahead', name: 'LLM A vs look-ahead B' },
    { a: 'heat', b: 'llm', name: 'Heat-rule A vs LLM B' },
    { a: 'anticipate', b: 'llm', name: 'Anticipating A vs LLM B' },
    { a: 'llm', b: 'llm', name: 'LLM A vs LLM B' },
    { a: 'heat', b: 'baseline', name: 'Reference: heat rule vs baseline LP', ref: true },
    { a: 'heat', b: 'lookahead', name: 'Reference: heat rule vs look-ahead B', ref: true },
    { a: 'anticipate', b: 'baseline', name: 'Reference: anticipate vs baseline LP', ref: true },
  ];
  let tourStop = false;
  async function llmSideMove(s, side, stats) {
    for (let tryNo = 0; tryNo < 2; tryNo++) {
      try { return await llmMove(s, side); } catch (err) { stats.lastError = err.message; if (/API key|HTTP 401|HTTP 402/.test(err.message)) throw err; }
    }
    stats.fallbacks++;
    return { llm: {} };
  }
  async function tourGame(base, mu, seed, stats) {
    const params = Object.assign({}, base, { seed, a_policy: mu.a, b_posture: mu.b === 'lookahead' ? 'baseline' : mu.b, lookahead: mu.b === 'lookahead' ? 1 : base.lookahead });
    const g = S.createSim(params, S.randomStockpile(seed));
    let removed = 0;
    for (let r = 1; !g.end_round && r <= params.rounds && !tourStop; r++) {
      const move = { llm: {} };
      if (mu.a === 'llm') {
        const ma = await llmSideMove(g, 'A', stats);
        stats.questions++;
        if (ma.llm.a) { move.llm.a = ma.llm.a; if (!ma.llm.a.valid) stats.illegal++; }
        if (ma.forceIdx !== undefined) move.forceIdx = ma.forceIdx;
      }
      if (mu.b === 'llm') {
        const mb = await llmSideMove(g, 'B', stats);
        stats.questions++;
        if (mb.llm.b) { move.llm.b = mb.llm.b; if (mb.llm.b.notes.length) stats.repaired++; }
        if (mb.bResult) move.bResult = mb.bResult;
      }
      if (tourStop) break;
      const st = await S.stepSim(g, move);
      if (!st) break;
      removed += st.seized + st.destroyed + st.blocked;
    }
    return { seed, type: g.a_type, breakout: g.cum_p >= params.breakout_goal, progress: g.cum_p, removed, finished: !tourStop };
  }
  async function runTournament() {
    if (!solverReady) { showToast('The solver is still loading.'); return; }
    if (!$('llm-key').value.trim()) { showToast('Enter an OpenRouter API key in the LLM player box first.'); return; }
    const n = Math.max(1, Math.min(50, parseInt($('tour-n').value, 10) || 5));
    const base = Object.assign({}, applied.params);
    const model = $('llm-model').value.trim();
    tourStop = false;
    $('btn-tour').disabled = true; $('btn-tour-stop').hidden = false;
    const out = $('tour-out');
    const res = TOUR_MATCHUPS.map((mu) => ({ mu, games: [], stats: { questions: 0, fallbacks: 0, illegal: 0, repaired: 0, lastError: '' } }));
    const render = (status) => {
      const rows = res.map((r) => {
        const g = r.games, k = g.length;
        const avg = (f) => (k ? fmt(sum(g.map(f)) / k, 0) : '–');
        const st = r.stats;
        const notes = r.mu.ref ? 'no LLM' : `${st.questions} questions${st.fallbacks ? `, ${st.fallbacks} unusable answers (policy or LP used)` : ''}${st.illegal ? `, ${st.illegal} illegal A moves` : ''}${st.repaired ? `, ${st.repaired} B plans repaired` : ''}`;
        return `<tr class="${r.mu.ref ? 'ref' : ''}"><td>${r.mu.name}</td><td class="num">${k ? `${g.filter((x) => x.breakout).length} / ${k}` : '–'}</td>
          <td class="num">${avg((x) => x.progress)}</td><td class="num">${avg((x) => x.removed)}</td><td>${notes}</td></tr>`;
      }).join('');
      out.innerHTML = `<p class="compare-sum">${status}</p><table class="compare-table"><thead><tr><th>Matchup (${model})</th><th class="num">Breakouts</th>
        <th class="num">B progress</th><th class="num">Units removed</th><th>LLM calls</th></tr></thead><tbody>${rows}</tbody></table>
        <button type="button" class="btn" id="btn-tour-csv">Download games as CSV</button>`;
      $('btn-tour-csv').addEventListener('click', () => {
        const lines = ['matchup,model,seed,a_type,breakout,progress,removed'];
        res.forEach((r) => r.games.forEach((x) => lines.push([JSON.stringify(r.mu.name), JSON.stringify(r.mu.ref ? '' : model), x.seed, x.type, x.breakout ? 1 : 0, x.progress.toFixed(1), x.removed.toFixed(1)].join(','))));
        const a = document.createElement('a');
        a.href = URL.createObjectURL(new Blob([lines.join('\n')], { type: 'text/csv' }));
        a.download = 'llm_tournament.csv'; a.click();
      });
    };
    const jobs = [];
    res.forEach((r) => { for (let seed = 1; seed <= n; seed++) jobs.push({ r, seed }); });
    jobs.sort((x, y) => (!!y.r.mu.ref) - (!!x.r.mu.ref));
    const total = jobs.length;
    let done = 0;
    render(`Running 0 of ${total} games…`);
    try {
      const worker = async () => {
        while (jobs.length && !tourStop) {
          const j = jobs.shift();
          const g = await tourGame(base, j.r.mu, j.seed, j.r.stats);
          if (g.finished) { j.r.games.push(g); done++; }
          render(`Running: ${done} of ${total} games done…`);
        }
      };
      await Promise.all([worker(), worker(), worker(), worker()]);
      render(tourStop ? `Stopped after ${done} games.` : `Done: ${done} games, seeds 1–${n}, with the settings above. A breakout means B reached ${base.breakout_goal}.`);
    } catch (err) {
      tourStop = true;
      render(`Stopped: ${err.message}`);
    } finally {
      $('btn-tour').disabled = false; $('btn-tour-stop').hidden = true;
    }
  }

  // ---------- Compare A's strategies at the round on screen ----------
  const COMPARE_NAMES = {
    heat: 'Heat rule (report)', corrected: 'Corrected heat reading', stage_eq: 'One-round equilibrium',
    doctrine_round: 'Doctrine mix, per round', doctrine_inspect: 'Always inspect (doctrine)',
    doctrine_strike: 'Always strike (doctrine)', anticipate: 'Anticipate B (heat estimate)',
    rollout: 'Rollout (simulate the rest of the game)',
    anticipate_full: 'Anticipate B (true stock)', best_action: 'Best single action, in hindsight',
  };
  const actionText = (a) => (a.kind === 'inspect' ? `Inspect ${a.set.map((i) => `F${i + 1}`).join(', ')}`
    : a.kind === 'facility' ? `Strike F${a.id}` : 'Blockade the ports');
  let compareKey = null;
  async function runCompare() {
    const round = Math.max(1, view);
    const out = $('compare-out');
    out.innerHTML = '<p class="compare-sum">Solving…</p>';
    $('btn-compare').disabled = true;
    try {
      const r = await S.compareRound(applied.params, applied.stock, round, llmMoves);
      compareKey = JSON.stringify([applied, round]);
      if (!r) { out.innerHTML = '<p class="compare-sum">The game is already over at this round.</p>'; return; }
      // Deployment lists only the policies the report discusses
      if (document.body.classList.contains('deploy')) r.rows = r.rows.filter((x) => x.policy !== 'doctrine_round');
      const cur = applied.params.a_policy === 'doctrine_game' ? (sim.doctrine === 'inspect' ? 'doctrine_inspect' : 'doctrine_strike') : applied.params.a_policy;
      const rows = r.rows.map((x) => `<tr class="${x.policy === cur ? 'current' : ''}${x.policy === 'best_action' ? 'best' : ''}">
        <td>${COMPARE_NAMES[x.policy]}${x.policy === cur ? ' (playing)' : ''}</td>
        <td>${actionText(x.top)}${x.policy !== 'best_action' ? ` <span class="muted">${fmt(100 * x.top_prob, 0)}%${x.support > 1 ? ` of ${x.support} actions` : ''}</span>` : ''}</td>
        <td class="num">${fmt(x.removed, 1)}</td><td class="num">${fmt(x.progress, 1)}</td></tr>`).join('');
      const pols = r.rows.filter((x) => x.policy !== 'best_action');
      const top = pols.reduce((b, x) => (x.removed - x.progress > b.removed - b.progress ? x : b));
      const best = r.rows[r.rows.length - 1];
      const st = sim.history[round];
      out.innerHTML = `<table class="compare-table"><thead><tr><th>A strategy${singleA() ? '' : ` (${r.intelK !== null && r.intelK !== undefined ? `intelligence ${fmt(S.INTEL_TYPES[r.intelK], 2)}` : `${typeName(r.type)}-type`} A)`}</th><th>Most likely action</th>
        <th class="num">Units removed</th><th class="num">B progress</th></tr></thead><tbody>${rows}</tbody></table>
        <p class="compare-sum">Round ${round}: expected values against B’s plan for this round. B plans against the heat rule whatever A plays. ` +
        `Among the strategies, <b>${COMPARE_NAMES[top.policy]}</b> does best here (${fmt(top.removed, 1)} removed, B progress ${fmt(top.progress, 1)}). ` +
        `The best single action would have been <b>${actionText(best.top)}</b> (${fmt(best.removed, 1)} removed, B progress ${fmt(best.progress, 1)})` +
        (st ? `; in this game A actually played <b>${st.blockade ? 'Blockade the ports' : st.strike ? `Strike F${st.strike.id}` : `Inspect ${st.inspections.map((v, i) => (v ? `F${i + 1}` : '')).filter(Boolean).join(', ')}`}</b>.` : '.') + '</p>';
    } catch (err) {
      out.innerHTML = `<p class="compare-sum">Couldn’t compare: ${err.message}</p>`;
    } finally {
      $('btn-compare').disabled = false;
    }
  }

  // A's type, in words, for either type model
  const typeLabel = (s) => (s.intelK !== null && s.intelK !== undefined
    ? `intelligence ${fmt(S.INTEL_TYPES[s.intelK], 2)}` : singleA() ? 'single' : `${typeName(s.type)}-type`);

  function render() {
    if (compareKey && compareKey !== JSON.stringify([applied, Math.max(1, view)])) { $('compare-out').innerHTML = ''; compareKey = null; }
    $('th-covert').textContent = sim.params.deep_covert ? 'Discreet + covert res' : 'Covert res';
    const st = sim.history[view];
    const R = maxRound();
    renderMap(st);
    renderActions(st);
    renderKpis(st);
    renderRanking(st);
    renderDetail(st);
    renderTable(st);
    renderCharts();
    renderFindings();

    $('top-round').textContent = view;
    $('type-chip-text').textContent = sim.intelK !== null && sim.intelK !== undefined
      ? `A: intelligence ${fmt(S.INTEL_TYPES[sim.intelK], 2)}${sim.params.intel_level === 'random' ? ' (drawn)' : ''}`
      : `A: ${typeName(sim.type)} type${sim.params.a_type === 'random' ? ' (drawn)' : ''}`;
    $('scrub-value').textContent = view;
    const sc = $('scrubber');
    sc.value = view;
    sc.style.setProperty('--pct', `${(view / R) * 100}%`);
    sc.setAttribute('aria-valuetext', `Round ${view} of ${R}`);
    updateScrubSolved();

    const insp = [];
    st.inspections.forEach((v, i) => { if (v > 0) insp.push(i + 1); });
    $('round-caption').textContent = view === 0
      ? `Round 0 of ${R} · initial setup · ${fmt(sum(st.m), 0)} units placed`
      : st.blockade
        ? `Round ${view} of ${R} · Country A blockades the ports instead of inspecting`
        : st.strike
        ? `Round ${view} of ${R} · Country A strikes ${strikeName(st.strike)} instead of inspecting`
        : `Round ${view} of ${R} · Country A inspects ${insp.map((i) => 'F' + i).join(', ')}`;
    if (view > 0 && view === sim.end_round) $('round-caption').textContent += ' · B breaks out, game over';

    $('btn-prev').disabled = view === 0;
    $('btn-reset').disabled = view === 0;
    const atEnd = view >= lastRound();
    $('btn-next').disabled = atEnd;
    $('next-label').textContent = atEnd ? 'Done' : view < solvedRound() ? 'Next' : 'Step';
    $('btn-next').title = view < solvedRound() ? 'Next round (→)' : 'Solve the next round (→)';
  }

  function select(i) {
    selected = i;
    if (sim) {
      const st = sim.history[view];
      for (let k = 1; k <= N; k++) {
        nodeEls[k].g.classList.toggle('selected', k === i);
        nodeEls[k].g.setAttribute('aria-pressed', k === i ? 'true' : 'false');
      }
      renderRanking(st);
      renderDetail(st);
      renderTable(st);
    }
  }

  // ---------- Four results (the report's examples) ----------
  function showExample(n) {
    document.querySelectorAll('.ex-tab').forEach((b) => b.setAttribute('aria-selected', b.dataset.ex === String(n) ? 'true' : 'false'));
    for (let k = 1; k <= 4; k++) $(`ex-${k}`).hidden = k !== n;
    if (n === 2 && !fpDrawn) drawFP();
  }
  async function loadExample(over, round, then) {
    if (!solverReady) { showToast('The solver is still loading. Try again in a moment.'); return; }
    stopPlay();
    setForm(Object.assign({}, MODEL_DEFAULTS, { a_type: 'H', b_belief: 'known', a_policy: 'heat', b_posture: 'baseline', network: 'current', contested: 0, b_learns: 0 }, over), S.randomStockpile(over.seed));
    applyForm();
    $('map-panel').scrollIntoView({ behavior: reduceMotion.matches ? 'auto' : 'smooth', block: 'start' });
    if (round) await goTo(round);
    if (then) await then();
  }
  // Fictitious play on the doctrine menu: breakouts per 100 games, single A (results/fp_doctrine_single.csv)
  const FP_A = ['Always inspect', 'Always strike', 'Always blockade', 'Heat rule'];
  const FP_B = ['Baseline', 'Rush', 'Stealth', 'Cautious', 'Stash, then surge'];
  const FP_P = [[1.00, 0.00, 1.00, 0.99, 0.00], [0.00, 0.33, 0.00, 0.00, 0.00], [0.99, 1.00, 0.96, 0.92, 0.84], [0.49, 0.34, 0.42, 0.42, 0.00]];
  const FP_COLORS = ['#4f6bff', '#ff3d7f', '#2fe0c2', '#ffb547', '#b9a4ff', '#9aa3c7', '#f08a5d'];
  let fpRuns = [], fpDrawn = false;
  function fictitiousPlay(ca, cb, iters) {
    ca = ca.slice(); cb = cb.slice();
    const marks = [], out = [];
    for (let e = 0; e <= Math.log10(iters) + 1e-9; e += 0.05) marks.push(Math.round(10 ** e));
    let mi = 0;
    for (let t = 1; t <= iters; t++) {
      const sa = sum(ca), sb = sum(cb);
      const x = ca.map((c) => c / sa), y = cb.map((c) => c / sb);
      const Ay = FP_P.map((row) => sum(row.map((v, j) => v * y[j])));
      const xA = FP_B.map((_, j) => sum(FP_P.map((row, i) => row[j] * x[i])));
      ca[Ay.indexOf(Math.min(...Ay))] += 1;
      cb[xA.indexOf(Math.max(...xA))] += 1;
      while (mi < marks.length && marks[mi] <= t) {
        if (marks[mi] === t) out.push({ t, a: ca[1] / sum(ca), b: cb[1] / sum(cb) });
        mi++;
      }
    }
    return out;
  }
  function fpStart(label, rnd) {
    const r = rnd || (() => 1);
    const ca = FP_A.map(() => (rnd ? Math.floor(r() * 50) : 1) + 1e-3), cb = FP_B.map(() => (rnd ? Math.floor(r() * 50) : 1) + 1e-3);
    return { label, pts: fictitiousPlay(ca, cb, 20000) };
  }
  function drawFP() {
    fpDrawn = true;
    if (!fpRuns.length) {
      fpRuns.push(fpStart('Uniform counts'));
      for (let k = 1; k <= 4; k++) { const g = S.makeRng ? S.makeRng(2026 + k) : Math.random; fpRuns.push(fpStart(`Random history ${k}`, g)); }
    }
    const W = 340, H = 190, L = 38, B = 28, T = 22;
    const chart = (title, field, eq) => {
      const X = (t) => L + (W - L - 8) * Math.log10(t) / Math.log10(20000);
      const Y = (v) => T + (H - T - B) * (1 - v);
      let g = `<svg viewBox="0 0 ${W} ${H}" class="fp-svg" role="img" aria-label="${title}"><text x="${L}" y="14" class="fp-title">${title}</text>`;
      [0, 0.5, 1].forEach((v) => { g += `<line x1="${L}" x2="${W - 8}" y1="${Y(v)}" y2="${Y(v)}" class="fp-grid"/><text x="${L - 6}" y="${Y(v) + 4}" class="fp-ax" text-anchor="end">${v}</text>`; });
      [1, 10, 100, 1000, 10000].forEach((t) => { g += `<text x="${X(t)}" y="${H - 8}" class="fp-ax" text-anchor="middle">${t >= 1000 ? `${t / 1000}k` : t}</text>`; });
      g += `<line x1="${L}" x2="${W - 8}" y1="${Y(eq)}" y2="${Y(eq)}" class="fp-eq"/>`;
      fpRuns.forEach((r, k) => { g += `<polyline fill="none" stroke="${FP_COLORS[k % FP_COLORS.length]}" stroke-width="1.6" points="${r.pts.map((p) => `${X(p.t).toFixed(1)},${Y(p[field]).toFixed(1)}`).join(' ')}"/>`; });
      return g + '</svg>';
    };
    const legend = fpRuns.map((r, k) => `<span><i style="background:${FP_COLORS[k % FP_COLORS.length]}"></i>${r.label}: ${fmt(100 * r.pts[r.pts.length - 1].a, 0)}% strike, ${fmt(100 * r.pts[r.pts.length - 1].b, 0)}% rush</span>`).join('');
    $('fp-charts').innerHTML = chart('A’s share of “always strike” (dotted: equilibrium 0.75)', 'a', 0.75) +
      chart('B’s share of “rush” (dotted: equilibrium 0.75)', 'b', 0.75) + `<p class="fp-legend">${legend}</p><p class="hint">x axis: iteration, log scale, up to 20,000.</p>`;
  }

  // Breakouts vs how often A anticipates, against a learning and a naive B (single A, seeds 1-100)
  const MIX_LEARN = [[0, 51], [0.1, 22], [0.25, 7], [0.4, 1], [0.5, 7], [0.75, 18], [0.9, 42], [1, 65]];
  const MIX_NAIVE = [[0, 49], [0.1, 38], [0.25, 7], [0.4, 4], [0.5, 0], [0.75, 0], [0.9, 0], [1, 0]];
  function drawMix() {
    const W = 340, H = 200, L = 36, B = 30, T = 22;
    const X = (l) => L + (W - L - 10) * l, Y = (v) => T + (H - T - B) * (1 - v / 70);
    let g = `<svg viewBox="0 0 ${W} ${H}" class="fp-svg" role="img" aria-label="Breakouts against how often A anticipates"><text x="${L}" y="14" class="fp-title">Breakouts per 100</text>`;
    [0, 35, 70].forEach((v) => { g += `<line x1="${L}" x2="${W - 10}" y1="${Y(v)}" y2="${Y(v)}" class="fp-grid"/><text x="${L - 6}" y="${Y(v) + 4}" class="fp-ax" text-anchor="end">${v}</text>`; });
    [0, 0.25, 0.5, 0.75, 1].forEach((l) => { g += `<text x="${X(l)}" y="${H - 14}" class="fp-ax" text-anchor="middle">${l * 100}%</text>`; });
    g += `<text x="${(L + W) / 2}" y="${H - 2}" class="fp-ax" text-anchor="middle">share of rounds A anticipates</text>`;
    [[MIX_LEARN, '#ff3d7f', 'B learns'], [MIX_NAIVE, '#2fe0c2', 'B doesn’t learn']].forEach(([d, c, name], k) => {
      g += `<polyline fill="none" stroke="${c}" stroke-width="2" points="${d.map(([l, v]) => `${X(l).toFixed(1)},${Y(v).toFixed(1)}`).join(' ')}"/>`;
      d.forEach(([l, v]) => { g += `<circle cx="${X(l)}" cy="${Y(v)}" r="3" fill="${c}"/>`; });
      g += `<text x="${L + 150}" y="${T + 14 + 14 * k}" class="fp-ax" text-anchor="start" fill="${c}" style="fill:${c}">${name}</text>`;
    });
    $('mix-chart').innerHTML = g + '</svg>';
  }

  // Policy iteration (results/pi_*.json, made by tools/policy_iteration.js)
  const PI = window.PI_DATA || [];
  let piIdx = 0;
  const PI_NAMES = { heat: 'Heat rule', corrected: 'Corrected heat', stage_eq: 'One-round equilibrium', anticipate: 'Anticipate B', doctrine_inspect: 'Always inspect', doctrine_strike: 'Always strike' };
  const PI_COLORS = { heat: '#9aa3c7', corrected: '#ffb547', stage_eq: '#4f6bff', anticipate: '#2fe0c2', doctrine_inspect: '#b9a4ff', doctrine_strike: '#ff3d7f' };
  function piSchedule() {
    const v = PI[piIdx];
    if (!v) return undefined;
    const R = sim ? sim.params.rounds : 20, n = v.schedule.length;
    const rounds = parseInt($('p-rounds') ? $('p-rounds').value : R, 10) || 20;
    return Array.from({ length: rounds }, (_, r) => v.schedule[Math.min(n - 1, Math.floor(r * n / rounds))]);
  }
  function renderPIOptions() {
    const sel = $('pi-variant');
    const deploy = document.body.classList.contains('deploy');
    const list = PI.map((v, k) => ({ v, k })).filter(({ v }) => !deploy || v.report);
    sel.innerHTML = list.map(({ v, k }) => `<option value="${k}">${v.label}</option>`).join('');
    if (!list.some(({ k }) => k === piIdx)) piIdx = list.length ? list[0].k : 0;
    sel.value = String(piIdx);
    renderPI();
  }
  function renderPI() {
    const v = PI[piIdx];
    if (!v) return;
    $('pi-desc').textContent = v.desc;
    $('pi-strip').innerHTML = v.schedule.map((p, s) => `<div class="pi-cell" style="--c:${PI_COLORS[p]}"><small>Rounds ${4 * s + 1}–${4 * s + 4}</small><b>${PI_NAMES[p]}</b></div>`).join('');
    $('pi-sum').innerHTML = `From the heat rule everywhere to this schedule in ${v.sweeps.length} sweeps: A’s cost ${fmt(v.start.cost, 0)} → <b>${fmt(v.final.cost, 0)}</b>, breakouts per 100 ${fmt(v.start.breakouts, 0)} → <b>${fmt(v.final.breakouts, 0)}</b>, B’s progress ${fmt(v.start.progress, 0)} → <b>${fmt(v.final.progress, 0)}</b>, strikes per game ${fmt(v.start.strikes, 1)} → ${fmt(v.final.strikes, 1)}.`;
    const head = v.menu.map((m) => `<th class="num">${PI_NAMES[m]}</th>`).join('');
    const rows = v.Q.map((row, s) => {
      const best = row.reduce((b, q, a) => (q.cost < row[b].cost ? a : b), 0);
      const lo = row[best].cost, hi = Math.max(...row.map((q) => q.cost));
      return `<tr><td>Rounds ${4 * s + 1}–${4 * s + 4}</td>${row.map((q, a) => `<td class="num pi-q${a === best ? ' pi-best' : ''}" style="--k:${hi > lo ? ((q.cost - lo) / (hi - lo)).toFixed(2) : 0}" title="${fmt(q.breakouts, 0)} breakouts per 100, progress ${fmt(q.progress, 0)}, ${fmt(q.strikes, 1)} strikes">${fmt(q.cost, 0)}</td>`).join('')}</tr>`;
    }).join('');
    $('pi-q').innerHTML = `<table class="compare-table pi-table"><thead><tr><th>Stage</th>${head}</tr></thead><tbody>${rows}</tbody></table>
      <p class="hint">Each cell: A’s average cost if that stage switches to that policy and every other stage keeps the learned schedule (lower is better; bold is the pick). Hover for breakouts, progress and strikes.</p>`;
  }

  // ---------- Deployment / Dev / Policy Rollout views ----------
  // Deployment shows only what the report covers: the single A (High type, which B knows), the
  // report's A policies and B postures, and its four results. Switching to it puts every hidden
  // setting back to the report's value, so nothing hidden still applies. Dev shows everything.
  // Policy Rollout replaces the page with the step-by-step rollout walkthrough.
  const QUIET_SEED = 4;
  const VIEW_ALIASES = { simple: 'deploy', explore: 'dev' };
  function setViewMode(mode, user) {
    mode = VIEW_ALIASES[mode] || mode;
    if (!['deploy', 'dev', 'rollout'].includes(mode)) mode = 'deploy';
    const rollout = mode === 'rollout';
    const deploy = mode !== 'dev';
    document.body.classList.toggle('deploy', deploy);
    document.body.classList.toggle('rollout-mode', rollout);
    $('rollout-view').hidden = !rollout;
    document.querySelector('main.layout').hidden = rollout;
    document.querySelectorAll('input[name="view_mode"]').forEach((r) => { r.checked = r.value === mode; });
    document.querySelectorAll('option[data-explore]').forEach((o) => { o.hidden = deploy; o.disabled = deploy; });
    try { localStorage.setItem('breakout_view', mode); } catch (e) { /* private mode */ }
    renderPIOptions();
    if (rollout) { stopPlay(); rvInit(); }
    if (!deploy) return;
    let changed = false;
    const reset = (id, v) => { const el = $(id); if (el.value !== v) { el.value = v; changed = true; } };
    ['p-a_policy', 'p-b_posture'].forEach((id) => {
      const el = $(id);
      if (el.selectedOptions[0] && el.selectedOptions[0].hasAttribute('data-explore')) reset(id, MODEL_DEFAULTS[el.name]);
    });
    reset('p-type_model', 'phi');
    reset('p-b_belief', 'known');
    const hi = document.querySelector('input[name="a_type"][value="H"]');
    if (!hi.checked) { hi.checked = true; changed = true; }
    PARAM_GROUPS.forEach((g) => g.params.forEach((p) => {
      if (!g.explore && !p.explore) return;
      const el = $(`p-${p.key}`);
      if (p.type === 'toggle') {
        if (el.checked !== !!MODEL_DEFAULTS[p.key]) { el.checked = !!MODEL_DEFAULTS[p.key]; changed = true; }
      } else if (parseFloat(el.value) !== MODEL_DEFAULTS[p.key]) { el.value = MODEL_DEFAULTS[p.key]; syncRange(el); changed = true; }
    }));
    if (changed && user) {
      $('p-type_model').dispatchEvent(new Event('change', { bubbles: true }));
      updateExperimentHints();
      updateTypeLabels();
      scheduleApply();
    }
  }

  // ---------- Policy Rollout walkthrough ----------
  const RV_STEPS = ['What A sees', 'Base policy π₀', 'Candidates', 'Simulate futures', 'Score them', 'Improve', 'Policy iteration'];
  const RV_COLORS = ['#4f6bff', '#ff3d7f', '#2fe0c2', '#ffb547'];
  let rvStep = 0, rvData = null, rvBusy = false, rvStarted = false, rvPiIdx = 0, rvPiStep = -1;
  const actName = (a) => (a.kind === 'inspect' ? `Inspect F${a.set.map((i) => i + 1).join(', F')}` : a.kind === 'facility' ? `Strike F${a.id}` : 'Blockade the ports');
  const modeName = { inspect: 'Inspect', facility: 'Strike', blockade: 'Blockade' };
  function rvParams(seed) {
    return Object.assign({}, S.DEFAULTS, { seed, a_type: 'H', b_belief: 'known', a_policy: 'heat', b_posture: 'baseline' }, window.RV_EXTRA || {});
  }
  function rvInit() {
    if (!$('rv-steps').childElementCount) {
      $('rv-steps').innerHTML = RV_STEPS.map((t, k) => `<button type="button" class="rv-step" data-k="${k}"><span>${k + 1}</span>${t}</button>`).join('');
      $('rv-steps').addEventListener('click', (e) => { const b = e.target.closest('.rv-step'); if (b) rvGo(+b.dataset.k); });
      $('rv-prev').addEventListener('click', () => rvGo(rvStep - 1));
      $('rv-next').addEventListener('click', () => rvGo(rvStep + 1));
      $('rv-form').addEventListener('submit', (e) => { e.preventDefault(); rvRun(); });
    }
    if (!rvStarted) { rvStarted = true; rvRun(); } else rvRender();
  }
  async function rvRun() {
    if (rvBusy) return;
    rvBusy = true;
    const seed = Math.max(1, parseInt($('rv-seed').value, 10) || 1);
    const round = Math.min(20, Math.max(1, parseInt($('rv-round').value, 10) || 1));
    const K = parseInt($('rv-k').value, 10) || 5;
    $('rv-run').disabled = true;
    $('rv-status').textContent = `Replaying seed ${seed} to round ${round} and simulating ${4 * K} futures…`;
    try {
      await S.loadSolver();
      const d = await S.rolloutExplain(rvParams(seed), S.randomStockpile(seed), round, K);
      if (!d) { $('rv-status').textContent = `B already broke out before round ${round} in seed ${seed}. Pick an earlier round.`; return; }
      rvData = Object.assign(d, { seed });
      $('rv-status').textContent = `Seed ${seed}, start of round ${round}: done.`;
      rvRender();
    } catch (err) {
      console.error(err);
      $('rv-status').textContent = 'The solver could not run. Check your connection and reload.';
    } finally { rvBusy = false; $('rv-run').disabled = false; }
  }
  function rvGo(k) {
    rvStep = Math.max(0, Math.min(RV_STEPS.length - 1, k));
    rvRender();
    $('rv-steps').scrollIntoView({ behavior: reduceMotion.matches ? 'auto' : 'smooth', block: 'nearest' });
  }
  function rvRender() {
    document.querySelectorAll('.rv-step').forEach((b) => {
      const k = +b.dataset.k;
      b.classList.toggle('done', k < rvStep);
      b.setAttribute('aria-current', k === rvStep ? 'step' : 'false');
    });
    $('rv-prev').disabled = rvStep === 0;
    $('rv-next').disabled = rvStep === RV_STEPS.length - 1;
    $('rv-next').innerHTML = rvStep === RV_STEPS.length - 1 ? 'Done' : `Next: ${RV_STEPS[rvStep + 1]}<svg class="ic" aria-hidden="true"><use href="#i-next"/></svg>`;
    if (!rvData && rvStep < 6) { $('rv-card').innerHTML = '<p class="hint">Simulating…</p>'; return; }
    $('rv-card').innerHTML = [rvState, rvBase, rvCands, rvFutures, rvScore, rvImprove, rvPI][rvStep]();
    if (rvStep === 5) $('rv-play').addEventListener('click', () => {
      const K = rvData.K;
      setViewMode('deploy', true);
      loadExample({ seed: rvData.seed, a_policy: 'rollout', rollout_k: K }, rvData.round);
    });
    if (rvStep === 6) rvPIWire();
  }
  const rvMath = (s) => `<div class="rv-math">${s}</div>`;
  const rvCandList = () => rvData.scores.map((s, c) => ({ s, c, color: RV_COLORS[c % RV_COLORS.length] }));
  const rvTop = () => rvData.probs.indexOf(Math.max(...rvData.probs));

  // Step 1: the state and A's heat estimate
  function rvState() {
    const d = rvData, max = Math.max(...d.m, ...d.m_hat, 1);
    const W = 560, H = 210, L = 34, B = 26, bw = (W - L - 10) / N;
    const Y = (v) => 14 + (H - 14 - B) * (1 - v / max);
    let g = `<svg viewBox="0 0 ${W} ${H}" class="rv-svg" role="img" aria-label="True stock and A's estimate by facility">`;
    [0, max / 2, max].forEach((v) => { g += `<line x1="${L}" x2="${W - 10}" y1="${Y(v)}" y2="${Y(v)}" class="fp-grid"/><text x="${L - 5}" y="${Y(v) + 4}" class="fp-ax" text-anchor="end">${fmt(v, 0)}</text>`; });
    for (let i = 0; i < N; i++) {
      const x = L + i * bw;
      g += `<rect x="${x + 4}" y="${Y(d.m[i])}" width="${bw / 2 - 5}" height="${Y(0) - Y(d.m[i])}" class="rv-true"><title>F${i + 1} true stock ${fmt(d.m[i], 0)}</title></rect>`;
      g += `<rect x="${x + bw / 2}" y="${Y(d.m_hat[i])}" width="${bw / 2 - 5}" height="${Y(0) - Y(d.m_hat[i])}" class="rv-est"><title>F${i + 1} A's estimate ${fmt(d.m_hat[i], 0)}</title></rect>`;
      g += `<text x="${x + bw / 2}" y="${H - 8}" class="fp-ax" text-anchor="middle">F${i + 1}</text>`;
    }
    g += '</svg>';
    return `<h3>Step 1 · What A sees at the start of round ${d.round}</h3>
      <p>B has made <b>${fmt(d.progress, 0)}</b> of the ${fmt(d.goal, 0)} progress it needs, with <b>${d.rounds - d.round + 1}</b> rounds left, and holds <b>${fmt(d.total, 0)}</b> units of stock. A knows the total (what it started with, plus imports, minus what A removed) but not where it is. It spreads the total by each facility’s share of the heat signature:</p>
      ${rvMath('m̂<sub>i</sub> = M · h<sub>i</sub> / Σ<sub>j</sub> h<sub>j</sub>')}
      ${g}
      <p class="rv-key"><span><i class="rv-k-true"></i>True stock (hidden from A)</span><span><i class="rv-k-est"></i>A’s heat estimate m̂</span></p>
      <p>Heat reflects where B <i>did</i> research, so the estimate is out of date: B moves stock every round. Rollout never looks at the hidden bars. Everything A simulates starts from m̂.</p>`;
  }
  // Step 2: the heat rule as a policy
  function rvBase() {
    const d = rvData, p = S.DEFAULTS;
    const rows = ['inspect', 'facility', 'blockade'].map((k) => {
      const best = d.actions.reduce((b, a, i) => (a.kind === k && (b < 0 || a.value > d.actions[b].value) ? i : b), -1);
      return best < 0 ? '' : `<tr><td>${modeName[k]}</td><td>${actName(d.actions[best])}</td><td class="num">${fmt(d.actions[best].value, 1)}</td><td class="num"><span class="rv-bar" style="--w:${(100 * d.kindProb[k]).toFixed(1)}"></span>${fmt(100 * d.kindProb[k], 1)}%</td></tr>`;
    }).join('');
    return `<h3>Step 2 · The base policy π₀: the heat rule</h3>
      <p>Rollout improves an existing policy, so it needs one to start from. Ours is the report’s heat rule. A scores every one of its 131 actions on its estimate, discounting the heat-based ones by its confidence ϕ = ${p.phi_high}:</p>
      ${rvMath(`inspect S: ϕ · δ<sub>idle</sub> · Σ<sub>i∈S</sub> m̂<sub>i</sub> &nbsp;&nbsp;·&nbsp;&nbsp; strike j: ϕ · m̂<sub>j</sub> &nbsp;&nbsp;·&nbsp;&nbsp; blockade: imports stopped (${fmt(p.import_amount * 3, 0)})`)}
      <p>It picks a mode with probability proportional to exp(best score in that mode / ζ), with ζ = ${p.zeta}, then that mode’s best target:</p>
      ${rvMath('π₀(mode) = exp(U<sub>mode</sub> / ζ) / Σ<sub>r</sub> exp(U<sub>r</sub> / ζ)')}
      <table class="compare-table"><thead><tr><th>Mode</th><th>Best target</th><th class="num">Score U</th><th class="num">π₀ probability</th></tr></thead><tbody>${rows}</tbody></table>
      <p>B’s LP knows this rule. That is the weakness rollout will expose: the heat rule only asks what is visible <i>now</i>, not what B will do about it.</p>`;
  }
  // Step 3: candidate actions
  function rvCands() {
    const d = rvData, top = rvTop();
    const cards = rvCandList().map(({ s, color }) => {
      const why = [];
      if (s.action.kind === 'inspect') why.push('best inspection');
      if (s.action.kind === 'facility') why.push('best strike');
      if (s.action.kind === 'blockade') why.push('blockade');
      if (s.draw) why.push('π₀’s own draw this round');
      return `<div class="rv-cand" style="--c:${color}"><b>${actName(s.action)}</b><small>${why.join(' · ')}</small><small>π₀ plays it with probability ${fmt(100 * d.probs[s.idx], 1)}%${s.idx === top ? ' (its most likely action)' : ''}</small></div>`;
    }).join('');
    return `<h3>Step 3 · Pick the candidate actions</h3>
      <p>Simulating all 131 actions would be slow, so A keeps a short list: the heat rule’s best target in each mode, plus the action π₀ itself drew this round.</p>
      ${rvMath('C = { best inspection, best strike, blockade, a ~ π₀ }')}
      <div class="rv-cands">${cards}</div>
      <p>Including π₀’s own action matters: if the simulations were exact, the action rollout picks could never do worse than the one π₀ would have played. That is the policy improvement guarantee, and it is why rollout is never worse than the heat rule on average.</p>`;
  }
  // Step 4: simulated futures, one line per future
  function rvFutures() {
    const d = rvData;
    const W = 330, H = 210, L = 40, B = 28, T = 26, R = 10;
    const r0 = d.round - 1, r1 = d.rounds, rs = Math.max(0, r0 - 3);
    const ymax = Math.max(d.goal * 1.05, ...d.scores.flatMap((s) => s.futures.map((f) => f.progress)));
    const ymin = Math.floor(d.history[rs] / 100) * 100;
    const X = (r) => L + (W - L - R) * (r - rs) / (r1 - rs);
    const Y = (v) => T + (H - T - B) * (1 - (v - ymin) / (ymax - ymin));
    const panel = ({ s, color }) => {
      const nb = s.futures.filter((f) => f.breakout).length;
      let g = `<svg viewBox="0 0 ${W} ${H}" class="rv-svg rv-small" role="img" aria-label="Simulated futures after ${actName(s.action)}">`;
      g += `<text x="${L}" y="14" class="fp-title" style="fill:${color}">${actName(s.action)}</text><text x="${W - R}" y="14" class="fp-ax" text-anchor="end">${nb} of ${s.futures.length} break out</text>`;
      [ymin, ymax].forEach((v) => { g += `<line x1="${L}" x2="${W - R}" y1="${Y(v)}" y2="${Y(v)}" class="fp-grid"/><text x="${L - 5}" y="${Y(v) + 4}" class="fp-ax" text-anchor="end">${fmt(v, 0)}</text>`; });
      for (let r = rs; r <= r1; r += 2) g += `<text x="${X(r)}" y="${H - 10}" class="fp-ax" text-anchor="middle">${r}</text>`;
      g += `<line x1="${L}" x2="${W - R}" y1="${Y(d.goal)}" y2="${Y(d.goal)}" class="rv-goal"/>`;
      g += `<rect x="${X(r0)}" y="${T}" width="${X(r0 + 1) - X(r0)}" height="${H - T - B}" class="rv-now"/>`;
      g += `<polyline fill="none" class="rv-past" points="${d.history.slice(rs).map((v, k) => `${X(rs + k).toFixed(1)},${Y(v).toFixed(1)}`).join(' ')}"/>`;
      s.futures.forEach((f) => {
        g += `<polyline fill="none" stroke="${color}" stroke-width="1.6" stroke-opacity=".8" points="${f.path.map((v, k) => `${X(r0 + k).toFixed(1)},${Y(v).toFixed(1)}`).join(' ')}"/>`;
        const last = f.path.length - 1;
        if (f.breakout) g += `<circle cx="${X(r0 + last)}" cy="${Y(f.path[last])}" r="3.5" fill="var(--pink)"/>`;
      });
      return g + '</svg>';
    };
    return `<h3>Step 4 · Simulate the rest of the game from each candidate</h3>
      <p>For each candidate a, A copies the game, puts B’s stock where its estimate says it is (it can’t see the truth), plays a this round, then lets π₀ play every later round while B answers with its LP. It does this K = ${d.K} times per candidate; the futures differ because π₀ draws its mode at random.</p>
      ${rvMath(`s<sub>${d.round}</sub> → a → π₀ → π₀ → … → round ${d.rounds} &nbsp;&nbsp;(K = ${d.K} futures per candidate, ${d.K * d.scores.length} games in all)`)}
      <div class="rv-multi">${rvCandList().map(panel).join('')}</div>
      <p class="rv-key"><span><i class="rv-k-past"></i>The real game so far</span><span><i class="rv-k-now"></i>This round</span><span><i class="rv-k-goal"></i>Breakout goal (${fmt(d.goal, 0)})</span><span><i class="rv-k-bo"></i>Breakout</span><span>x axis: round · y axis: B’s cumulative progress</span></p>`;
  }
  // Step 5: score = 1000 x breakout + final progress, averaged over futures
  function rvScore() {
    const d = rvData;
    const lo = Math.min(...d.scores.map((s) => s.score)), hi = Math.max(...d.scores.map((s) => s.score), 1);
    const rows = rvCandList().map(({ s, color }) => `<tr${s.idx === d.best ? ' class="best"' : ''}><td><i class="rv-dot" style="background:${color}"></i>${actName(s.action)}</td>
      <td class="rv-futs">${s.futures.map((f) => `<span class="${f.breakout ? 'bo' : ''}" title="final progress ${fmt(f.progress, 0)}${f.breakout ? `, breakout in round ${f.end_round}` : ''}">${fmt(f.cost, 0)}</span>`).join('')}</td>
      <td class="num"><span class="rv-bar" style="--w:${(100 * s.score / hi).toFixed(1)};--c:${color}"></span><b>${fmt(s.score, 0)}</b></td></tr>`).join('');
    return `<h3>Step 5 · Score each future, average per candidate</h3>
      <p>A’s cost for a simulated game is B’s final progress, plus a penalty of 1000 if B broke out, so any breakout is worse than any non-breakout. Averaging over the K futures estimates the value of playing a now and following π₀ afterwards:</p>
      ${rvMath(`c = 1000 · 1[C<sub>T</sub> ≥ G] + C<sub>T</sub> &nbsp;&nbsp;&nbsp; Q̂<sub>π₀</sub>(s, a) = (1/K) Σ<sub>k=1..K</sub> c<sub>k</sub>`)}
      <table class="compare-table rv-score"><thead><tr><th>Candidate a</th><th>Cost of each future (red: breakout)</th><th class="num">Q̂(s, a)</th></tr></thead><tbody>${rows}</tbody></table>
      <p class="hint">${lo < hi ? `The spread between the best and worst candidate is ${fmt(hi - lo, 0)}. ` : ''}With small K the estimates are noisy; the step that follows is only as good as these averages.</p>`;
  }
  // Step 6: choose the argmin; this one step of improvement, every round, is the rollout policy
  function rvImprove() {
    const d = rvData, top = rvTop();
    const best = d.scores.find((s) => s.idx === d.best), topS = d.scores.find((s) => s.idx === top);
    const same = d.best === top;
    return `<h3>Step 6 · Improve: play the best candidate</h3>
      ${rvMath('π₁(s) = argmin<sub>a ∈ C</sub> Q̂<sub>π₀</sub>(s, a)')}
      <p>Rollout plays <b>${actName(best.action)}</b> (Q̂ = ${fmt(best.score, 0)}). ${same ? 'That is also the heat rule’s most likely action here, so in this state rollout agrees with π₀.' : `The heat rule would most likely have played <b>${actName(topS ? topS.action : d.actions[top])}</b>${topS ? ` (Q̂ = ${fmt(topS.score, 0)})` : ''}. Looking ahead shows that its choice leaves B better off.`}</p>
      <p>Doing this at every round, from whatever state the real game reaches, defines a new policy π₁: the rollout policy. It is exactly one step of policy iteration starting from π₀. Because π₀’s own action is always a candidate, the policy improvement theorem gives</p>
      ${rvMath('Q<sub>π₀</sub>(s, π₁(s)) ≤ V<sub>π₀</sub>(s) for every s &nbsp;⇒&nbsp; V<sub>π₁</sub>(s) ≤ V<sub>π₀</sub>(s)')}
      <p>(exactly, with perfect Q; approximately, with K simulated futures). Over 100 games:</p>
      <table class="compare-table"><thead><tr><th>A policy (baseline B)</th><th class="num">Breakouts per 100</th><th class="num">B progress</th></tr></thead><tbody>
        <tr><td>π₀: heat rule</td><td class="num">49</td><td class="num">926</td></tr>
        <tr><td>π₁: rollout, K = 1</td><td class="num">31</td><td class="num">844</td></tr>
        <tr><td>π₁: rollout, K = 3</td><td class="num">27</td><td class="num">790</td></tr>
        <tr class="best"><td>π₁: rollout, K = 5</td><td class="num">24</td><td class="num">769</td></tr>
        <tr class="ref"><td>Rollout from the true stock, K = 3 (perfect intelligence)</td><td class="num">4</td><td class="num">631</td></tr>
      </tbody></table>
      <p class="hint">The model of B matters: if B really rushes and A’s simulations assume the baseline B, rollout allows 47 breakouts, worse than the heat rule’s 34 against that B.</p>
      <button type="button" class="btn" id="rv-play">Play seed ${d.seed} with rollout (K = ${d.K}) from round ${d.round}</button>`;
  }
  // Step 7: repeat evaluation and improvement over stage schedules (policy iteration)
  function rvPI() {
    const opts = PI.map((v, k) => ({ v, k })).filter(({ v }) => v.report || !document.body.classList.contains('deploy'));
    return `<h3>Step 7 · Keep improving: policy iteration</h3>
      <p>Rollout takes one improvement step. Policy iteration repeats the two halves, <b>evaluate</b> the current policy and <b>improve</b> it against that evaluation, until nothing changes. A full policy over every possible state is too big to search, so A chooses one policy per stage of the game: 5 stages of 4 rounds, each from a menu. Evaluating a schedule means playing 100 games with it (seeds 1–100):</p>
      ${rvMath('J(σ) = (1/100) Σ<sub>games</sub> [ 1000 · 1[breakout] + C<sub>T</sub> + strike cost × strikes ] &nbsp;&nbsp;&nbsp; σ<sub>s</sub> ← argmin<sub>π ∈ menu</sub> J(σ with stage s set to π)')}
      <p>One stage at a time, last stage first, A tries every policy in that stage with the others fixed and keeps the best. A sweep covers all 5 stages; it stops when a sweep changes nothing. Each switch can only lower J, so it always converges, to a schedule that no single-stage change can improve.</p>
      <label for="rv-pi-variant" class="select-label">Menu and strike cost</label>
      <select id="rv-pi-variant" class="select pi-select">${opts.map(({ v, k }) => `<option value="${k}"${k === rvPiIdx ? ' selected' : ''}>${v.label}</option>`).join('')}</select>
      <div class="rv-pi-ctrl"><button type="button" class="btn btn-sm" id="rv-pi-prev">Back</button><input type="range" id="rv-pi-range" min="-1" value="-1" step="1"><button type="button" class="btn btn-sm" id="rv-pi-next">Next evaluation</button><button type="button" class="btn btn-sm" id="rv-pi-end">Jump to the end</button></div>
      <div id="rv-pi-body"></div>`;
  }
  function rvPIWire() {
    const sel = $('rv-pi-variant');
    if (!PI[rvPiIdx] || ![...sel.options].some((o) => +o.value === rvPiIdx)) rvPiIdx = +sel.options[0].value;
    sel.value = String(rvPiIdx);
    const range = $('rv-pi-range');
    const sync = () => { range.max = PI[rvPiIdx].steps.length; range.value = rvPiStep; rvRangeFill(range); rvPIDraw(); };
    sel.addEventListener('change', () => { rvPiIdx = +sel.value; rvPiStep = -1; sync(); });
    range.addEventListener('input', () => { rvPiStep = +range.value; rvRangeFill(range); rvPIDraw(); });
    $('rv-pi-prev').addEventListener('click', () => { rvPiStep = Math.max(-1, rvPiStep - 1); sync(); });
    $('rv-pi-next').addEventListener('click', () => { rvPiStep = Math.min(PI[rvPiIdx].steps.length, rvPiStep + 1); sync(); });
    $('rv-pi-end').addEventListener('click', () => { rvPiStep = PI[rvPiIdx].steps.length; sync(); });
    sync();
  }
  function rvRangeFill(r) { r.style.setProperty('--pct', `${100 * (+r.value - +r.min) / Math.max(1, +r.max - +r.min)}%`); }
  function rvPIDraw() {
    const v = PI[rvPiIdx], steps = v.steps, n = steps.length;
    const strip = (sched, hl) => `<div class="pi-strip">${sched.map((p, s) => `<div class="pi-cell${s === hl ? ' rv-hl' : ''}" style="--c:${PI_COLORS[p]}"><small>Rounds ${4 * s + 1}–${4 * s + 4}</small><b>${PI_NAMES[p]}</b></div>`).join('')}</div>`;
    // cost after each evaluation: the best Q in that stage
    const costs = [v.start.cost, ...steps.map((st) => Math.min(...st.Q.map((q) => q.cost)))];
    const W = 600, H = 150, L = 44, B = 24, T = 10;
    const hi = Math.max(...costs), lo = Math.min(...costs);
    const X = (k) => L + (W - L - 40) * k / n, Y = (c) => T + (H - T - B) * (1 - (c - lo) / Math.max(1, hi - lo));
    let g = `<svg viewBox="0 0 ${W} ${H}" class="rv-svg" role="img" aria-label="A's cost after each evaluation">`;
    [lo, hi].forEach((c) => { g += `<line x1="${L}" x2="${W - 10}" y1="${Y(c)}" y2="${Y(c)}" class="fp-grid"/><text x="${L - 5}" y="${Y(c) + 4}" class="fp-ax" text-anchor="end">${fmt(c, 0)}</text>`; });
    for (let k = 5; k <= n; k += 5) g += `<line x1="${X(k)}" x2="${X(k)}" y1="${T}" y2="${H - B}" class="fp-grid"/><text x="${X(k)}" y="${H - 8}" class="fp-ax" text-anchor="middle">sweep ${k / 5}</text>`;
    const upto = Math.min(n, Math.max(0, rvPiStep + 1));
    g += `<polyline fill="none" stroke="var(--teal)" stroke-width="2" points="${costs.slice(0, upto + 1).map((c, k) => `${X(k).toFixed(1)},${Y(c).toFixed(1)}`).join(' ')}"/>`;
    g += `<circle cx="${X(upto)}" cy="${Y(costs[upto])}" r="4" fill="var(--teal)"/></svg>`;
    let body;
    if (rvPiStep < 0) {
      body = `<p><b>Start:</b> the heat rule in every stage. J = <b>${fmt(v.start.cost, 0)}</b> (${fmt(v.start.breakouts, 0)} breakouts per 100, B progress ${fmt(v.start.progress, 0)}).</p>${strip(['heat', 'heat', 'heat', 'heat', 'heat'], -1)}`;
    } else if (rvPiStep >= n) {
      body = `<p><b>Converged after ${v.sweeps.length} sweeps:</b> the last sweep changed nothing, so no single-stage switch lowers J. J fell from ${fmt(v.start.cost, 0)} to <b>${fmt(v.final.cost, 0)}</b>; breakouts per 100 from ${fmt(v.start.breakouts, 0)} to <b>${fmt(v.final.breakouts, 0)}</b>; B’s progress from ${fmt(v.start.progress, 0)} to ${fmt(v.final.progress, 0)}.</p>${strip(v.schedule, -1)}
        <p class="hint">This is the best schedule the menu offers in the sense policy iteration guarantees: a fixed point of stage-by-stage improvement. A richer menu (the full menu adds anticipating A) finds a lower J.</p>
        <button type="button" class="btn" id="rv-pi-play">Play seed 1 with this schedule</button>`;
    } else {
      const st = steps[rvPiStep];
      const qs = st.Q.map((q) => q.cost), qlo = Math.min(...qs), qhi = Math.max(...qs);
      const rows = v.menu.map((m, a) => `<tr${m === st.pick ? ' class="best"' : ''}><td><i class="rv-dot" style="background:${PI_COLORS[m]}"></i>${PI_NAMES[m]}${m === st.before[st.stage] ? ' <small class="muted">(current)</small>' : ''}</td><td class="num"><span class="rv-bar" style="--w:${(100 * qs[a] / qhi).toFixed(1)};--c:${PI_COLORS[m]}"></span>${fmt(qs[a], 0)}</td><td class="num">${fmt(st.Q[a].breakouts, 0)}</td></tr>`).join('');
      const changed = st.pick !== st.before[st.stage];
      const after = st.before.slice(); after[st.stage] = st.pick;
      body = `<p><b>Sweep ${st.sweep}, evaluation ${rvPiStep + 1} of ${n}:</b> try every policy in rounds ${4 * st.stage + 1}–${4 * st.stage + 4}, other stages fixed.</p>${strip(st.before, st.stage)}
        <table class="compare-table rv-score"><thead><tr><th>Policy in this stage</th><th class="num">J (100 games)</th><th class="num">Breakouts per 100</th></tr></thead><tbody>${rows}</tbody></table>
        <p>${changed ? `Switch to <b>${PI_NAMES[st.pick]}</b>: J ${fmt(st.Q[v.menu.indexOf(st.before[st.stage])].cost, 0)} → <b>${fmt(qlo, 0)}</b>.` : `Keep <b>${PI_NAMES[st.pick]}</b>: nothing in the menu beats it here.`}</p>${changed ? strip(after, st.stage) : ''}`;
    }
    $('rv-pi-body').innerHTML = `${g}${body}`;
    if ($('rv-pi-play')) $('rv-pi-play').addEventListener('click', () => {
      piIdx = rvPiIdx;
      setViewMode('deploy', true);
      renderPIOptions();
      loadExample({ seed: 1, a_policy: 'schedule' }, 0);
    });
  }

  // ---------- wiring ----------
  function wire() {
    document.querySelectorAll('input[name="view_mode"]').forEach((r) => r.addEventListener('change', () => setViewMode(r.value, true)));
    $('btn-next').addEventListener('click', () => { stopPlay(); goTo(view + 1); });
    $('btn-prev').addEventListener('click', () => { stopPlay(); goTo(view - 1); });
    $('btn-reset').addEventListener('click', () => { stopPlay(); goTo(0); });
    $('btn-play').addEventListener('click', togglePlay);
    $('btn-compare').addEventListener('click', runCompare);
    document.querySelectorAll('.ex-tab').forEach((b) => b.addEventListener('click', () => showExample(+b.dataset.ex)));
    $('pi-variant').addEventListener('change', () => { piIdx = +$('pi-variant').value; renderPI(); if ($('p-a_policy').value === 'schedule') scheduleApply(); });
    renderPI();
    $('ex1-learn').addEventListener('click', () => loadExample({ seed: 1, a_policy: 'anticipate', b_learns: 1 }, 0));
    $('ex1-mix').addEventListener('click', () => loadExample({ seed: 1, a_policy: 'anticipate_mix', ant_mix: 0.4, b_learns: 1 }, 0));
    drawMix();
    $('ex3-schedule').addEventListener('click', () => loadExample({ seed: 1, a_policy: 'schedule' }, 0));
    $('ex1-load').addEventListener('click', () => loadExample({ seed: 1 }, 11, runCompare));
    $('ex1-heat').addEventListener('click', () => loadExample({ seed: 1 }, 0));
    $('ex1-eq').addEventListener('click', () => loadExample({ seed: 1, a_policy: 'stage_eq' }, 0));
    $('ex3-load').addEventListener('click', () => loadExample({ seed: 5, a_policy: 'rollout' }, 0));
    $('ex3-walk').addEventListener('click', () => { setViewMode('rollout', true); window.scrollTo(0, 0); });
    const quiet = { a_policy: 'stage_eq', remote_on: 1, remote_amt: 0 };
    $('ex4-quiet').addEventListener('click', () => loadExample(Object.assign({ seed: QUIET_SEED }, quiet), 0));
    $('ex4-w').addEventListener('click', () => loadExample(Object.assign({ seed: QUIET_SEED, a_est_w: 0.5 }, quiet), 0));
    $('ex4-audit').addEventListener('click', () => loadExample(Object.assign({ seed: QUIET_SEED, audit_share: 0.25 }, quiet), 0));
    $('ex2-random').addEventListener('click', () => { fpRuns.push(fpStart(`Your history ${fpRuns.length - 4}`, Math.random)); drawFP(); });
    document.querySelectorAll('[data-net]').forEach((b) => b.addEventListener('click', () => loadExample({ seed: 1, network: b.dataset.net }, 0, () => { $('p-network').value = b.dataset.net; })));
    $('btn-tour').addEventListener('click', runTournament);
    $('btn-tour-stop').addEventListener('click', () => { tourStop = true; });
    initLLM();
    $('scrubber').addEventListener('input', (e) => {
      stopPlay();
      goTo(parseInt(e.target.value, 10));
    });
    $('table-body').addEventListener('click', (e) => {
      const tr = e.target.closest('tr');
      if (tr) select(parseInt(tr.dataset.id, 10));
    });
    document.addEventListener('keydown', (e) => {
      const tag = (e.target.tagName || '').toLowerCase();
      if (['input', 'select', 'textarea', 'button', 'summary'].includes(tag) || e.target.closest('.fac, .bar-col')) return;
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      if (e.key === 'ArrowRight') { e.preventDefault(); stopPlay(); goTo(view + 1); }
      else if (e.key === 'ArrowLeft') { e.preventDefault(); stopPlay(); goTo(view - 1); }
      else if (e.key === 'Home') { e.preventDefault(); stopPlay(); goTo(0); }
      else if (e.key === ' ') { e.preventDefault(); togglePlay(); }
    });
    // Pause playback when the tab is hidden
    document.addEventListener('visibilitychange', () => { if (document.hidden) stopPlay(); });
  }

  function init() {
    buildForm();
    buildMap();
    wire();
    let mode = 'deploy';
    try { mode = localStorage.getItem('breakout_view') || 'deploy'; } catch (e) { /* private mode */ }
    setViewMode(mode, false);
    applyForm();
    S.loadSolver()
      .then(() => { solverReady = true; setSolverChip('ready', 'HiGHS solver ready'); })
      .catch((err) => {
        console.error(err);
        setSolverChip('error', 'Solver failed to load');
        showToast('The LP solver could not be loaded. Check your internet connection and reload the page.');
      });
  }

  init();
})();
