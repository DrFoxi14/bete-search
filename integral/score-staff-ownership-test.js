'use strict'
const assert=require('node:assert/strict')
const {ownership}=require('./score-staff-ownership')
const r={heads:[{id:7,staff:0},{id:8,staff:0}],barlines:[{id:5,U:0},{id:6,U:4}]}
const events=[1,2].map((x,i)=>({kind:'stem',ref:i,staff:1,heads:[i+7],lo:x,hi:x,
	choices:[{ticks:'1'},{ticks:'2'}],retained:[0,1]}))
const m={vars:events,unit:'1',independent:[{ids:[0,1],rows:[0]}],
	rows:[{kind:'incidence',target:'0',terms:[{id:0,values:['1','2']},{id:1,values:['-1','-2']}]}]}
const v={sides:[{staff:0,bars:[5,6],options:[{ticks:'2'},{ticks:'3'}]}]}
const prior=structuredClone([r,m,v])
const q=ownership(r,m,v)
assert.deepEqual([r,m,v],prior)
assert(q.conditional&&!q.reconstructed)
assert.deepEqual(q.intervals[0].readings.map(t=>t.differences),[['0','1'],['-2','-1']])
assert.deepEqual(q.intervals[0].readings.map(t=>t.events[1].onset),['1','2'])
for(const [change,reason] of [
	[(r,m)=>m.vars[1].lo=1,'overlap'],
	[(r,m)=>m.vars[1].hi=4,'boundary-contact'],
	[r=>r.heads[1].staff=1,'external-contact'],
	[(r,m)=>{r.heads.push({id:9,staff:1});m.vars[1].heads.push(9)},'split-chord']
]){
	const [a,b]=structuredClone([r,m])
	change(a,b)
	const [t]=ownership(a,b,v).intervals
	assert(t.reasons.includes(reason))
	assert(!t.readings)
}
