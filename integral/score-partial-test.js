'use strict'
const assert=require('node:assert/strict')
const {partial}=require('./score-partial')
const opts=[{flag:0,d:0,count:0,ticks:'4'},{flag:1,d:0,count:0,ticks:'2'}]
const m={vars:[0,1,2].map(ref=>({kind:'stem',ref,choices:opts}))}
const sides=[0,1,2].map(i=>({staff:i===2?1:0,ids:[i],events:[i],
	options:opts.map(({ticks},pick)=>({ticks,picks:[pick],voices:[[i]]}))}))
const v={sides,systems:[{bars:[0,1],sides:[0]},{bars:[1,2],sides:[1,2]}]}
const o={sides:sides.map((s,i)=>({readings:s.options.map((q,option)=>({option,events:[{id:i,pick:option}]}))}))}
const chain={ids:[0,1],links:[[0,1],[1,2]]}
const prior={readings:[{id:0,result:{witnesses:[{ticks:'2'}]}}],
	witnesses:opts.map(({ticks})=>({events:[{id:0}],intervals:[{ticks:'2',options:[1]},{ticks}]}))}
const run=()=>partial(m,v,o,chain,prior,1)
const result=run()
assert(result.parts.every(p=>!p.unique))
assert(result.repeated.parts.every(p=>p.unique&&p.allLevels&&p.readings[0].option===1))
assert(result.solutions.every(t=>t.options[0][0]===1))
assert.equal(result.reconstructed,false)
prior.witnesses[0].events.push({id:1})
assert.equal(run().reason,'shared-onset-needs-review')
prior.witnesses[0].events.pop()
o.sides[1].readings=[]
assert.equal(run().reason,'no-complete-order')
