import json, glob, csv, os
R='/home/user/proliferation-game/results'
def load(pat):
    out={}
    for f in glob.glob('/tmp/mx/sc/'+pat):
        for l in open(f):
            r=json.loads(l); out.setdefault(r['label'],[]).append(r)
    # merge chunks
    m={}
    for k,v in out.items():
        n=len(v); m[k]={x:sum(r[x] for r in v)/n for x in ['breakouts','progress','removed','strikes','inspects','blockades','maxshare','cost']}
    return m
HDR="Setting: single A (ϕ = 0.7, no types; B knows A's policy), **B's budget 100 and a strike cost of 100** (in units of B progress) for A. The strike cost enters A's one-round equilibrium LP, rollout's and policy iteration's cost (1000 × breakout + B's final progress + 100 × strikes) and the anticipating A's action value; the heat rule is unchanged. Site engine (js/sim.js), baseline B unless noted, seeds 1–100.\n"
F=load('out_full.jsonl'); L=load('out_learnb.jsonl'); RO=load('out_rollout.jsonl'); RQ=load('out_req_*.jsonl')
md=['# Full game, strike cost 100, budget 100\n',HDR,'| A policy | Breakouts / 100 | Mean progress | Removed | Strikes / inspect / blockade rounds | A cost (1000·breakout + progress + 100·strikes) |','|---|---|---|---|---|---|']
for lab,name in [('heat','Heat rule'),('stage_eq','One-round equilibrium (strike cost 100 in the LP)'),('stage_eq_true','Equilibrium on the true stock (benchmark)'),('stage_eq_free','For reference: equilibrium that ignores the cost (free strikes in the LP)')]:
    r=F[lab]; md.append(f"| {name} | {r['breakouts']:.0f} | {r['progress']:.0f} | {r['removed']:.0f} | {r['strikes']:.1f} / {r['inspects']:.1f} / {r['blockades']:.1f} | {r['cost']:.0f} |")
md.append('\nStrike-cost sweep at budget 80 (equilibrium A): cost 0 → 0 breakouts, 50 → 1, 100 → 6, 150–400 → 3. A strike cost alone cannot lift the equilibrium off zero: it stops striking and inspects/blockades instead. Budget 90 + cost 100: equilibrium 10, heat 66; budget 95: 22 / 80; budget 100: 33 / 84.')
open(f'{R}/full_game_strikecost.md','w').write('\n'.join(md)+'\n')

md=['# Rollout, strike cost 100, budget 100\n',HDR,'| Real B | A policy | Breakouts / 100 | Mean progress | Removed | Strikes | A cost |','|---|---|---|---|---|---|---|']
rows=[('baseline','Heat rule',F['heat'])]+[('baseline',f'Rollout of the heat rule, K={k}',RO[f'rollout K={k}']) for k in (1,3,5)]
rows.append(('baseline','Rollout of the heat rule from the true stock, K=3',RO['rollout true K=3']))
if 'rollout eq K=3' in RQ: rows.append(('baseline','Rollout of the one-round equilibrium, K=3',RQ['rollout eq K=3']))
rows.append(('baseline','One-round equilibrium (no rollout)',F['stage_eq']))
for k,lab in [('rush heat','Heat rule'),('rush rollout right','Rollout (heat), right model of B'),('rush rollout wrong','Rollout (heat), assumes baseline B')]:
    if k in RO: rows.append(('rush',lab,RO[k]))
for b,n,r in rows: md.append(f"| {b} | {n} | {r['breakouts']:.0f} | {r['progress']:.0f} | {r['removed']:.0f} | {r['strikes']:.1f} | {r['cost']:.0f} |")
open(f'{R}/rollout_strikecost.md','w').write('\n'.join(md)+'\n')

md=['# Anticipating A vs a learning B, strike cost 100, budget 100\n',HDR,'λ = share of rounds A plays the anticipating action (heat rule otherwise). With b_learns, B holds a belief (prior 0.1) that A anticipates and updates it by Bayes\' rule.\n','| λ | B learns: breakouts / 100 | progress | B doesn\'t learn: breakouts / 100 | progress |','|---|---|---|---|---|']
for lam in [0,0.1,0.25,0.4,0.5,0.75,0.9,1]:
    a=L[f'mix {lam} learn 1']; b=L[f'mix {lam} learn 0']
    md.append(f"| {lam} | {a['breakouts']:.0f} | {a['progress']:.0f} | {b['breakouts']:.0f} | {b['progress']:.0f} |")
md.append(f"\n- vs learning B, one-round equilibrium: {L['eq vs learning']['breakouts']:.0f} breakouts / 100, progress {L['eq vs learning']['progress']:.0f}")
md.append(f"- vs learning B, level-2 anticipation: {L['anticipate2 vs learning']['breakouts']:.0f} breakouts / 100, progress {L['anticipate2 vs learning']['progress']:.0f}")
open(f'{R}/learning_b_strikecost.md','w').write('\n'.join(md)+'\n')

NAMES={'heat':'heat rule','corrected':'corrected heat','stage_eq':'one-round equilibrium','anticipate':'anticipate B','doctrine_inspect':'always inspect','doctrine_strike':'always strike'}
md=['# Policy iteration, strike cost 100, budget 100\n',HDR,'5 stages of 4 rounds; start = heat rule in every stage; one stage at a time, last first, until no switch lowers A\'s cost (1000 × breakout + progress + 100 × strikes).\n']
for key,title in [('noanticipate','Signals only (heat, corrected, equilibrium, always inspect, always strike)'),('full','Full menu (adds anticipate B)')]:
    f=f'{R}/pi_{key}_strikecost.json'
    if not os.path.exists(f): continue
    d=json.load(open(f)); it=d['iterations']; fin=d['final']; st=it[0]['start_value']
    md+= [f'## {title}\n', 'Schedule: '+' → '.join(NAMES[x] for x in fin['schedule'])+'\n',
          f"Cost {st['cost']:.0f} → {fin['cost']:.0f}; breakouts / 100 {st['breakouts']:.0f} → {fin['breakouts']:.0f}; progress {st['progress']:.0f} → {fin['progress']:.0f}; strikes {st['strikes']:.1f} → {fin['strikes']:.1f}.\n",
          '| Stage | '+' | '.join(NAMES[m] for m in d['menu'])+' |','|---|'+'---|'*len(d['menu'])]
    last={s['stage']:s for s in it[-1]['stages']}
    for s in range(5):
        Q=[q['cost'] for q in last[s]['Q']]; b=Q.index(min(Q))
        md.append(f'| rounds {4*s+1}–{4*s+4} | '+' | '.join((f'**{q:.0f}**' if k==b else f'{q:.0f}') for k,q in enumerate(Q))+' |')
    md.append('')
open(f'{R}/policy_iteration_strikecost.md','w').write('\n'.join(md)+'\n')
print('ok')
