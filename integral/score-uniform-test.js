'use strict'
const assert=require('node:assert/strict')
const {uniform}=require('./score-uniform')
function fixture(){
	const chain={ids:[1,0],links:[[0,1],[1,2]]}
	const systems=[[0,1],[1,2]].map((bars,i)=>({bars,sides:[i],common:(i?['4','3']:['4']).map(ticks=>({ticks}))}))
	const sides=systems.map((s,i)=>({staff:0,ids:[i],events:[i],options:s.common.map(({ticks},pick)=>({ticks,picks:[pick]}))}))
	const v={systems,sides,assumptions:[]}
	const m={vars:sides.map((s,i)=>({kind:'stem',ref:i,heads:[i],choices:s.options.map(t=>({ticks:t.ticks,d:0,flag:0,count:1}))}))}
	const o={sides:sides.map((s,i)=>({readings:s.options.map(({ticks},option)=>({option,events:[{id:i,pick:option,onset:'0',ticks}]}))}))}
	const readings=systems.map(({bars},id)=>({id,result:{bars,unique:true,witnesses:[{ticks:sides[id].options[id].ticks,
		parts:[{index:id,readings:[o.sides[id].readings[id]]}]}]}}))
	return {v,m,o,readings,chain}
}
function trial(change=()=>{}){
	const f=fixture()
	change(f)
	const old=structuredClone(f)
	const result=uniform(f.m,f.v,f.o,f.chain,f.readings)
	assert.deepEqual(f,old)
	return result
}
const a=trial()
assert.equal(a.ticks,'4')
assert.equal(a.previous[0].result.witnesses[0].ticks,'3')
assert.deepEqual(a.order,[[0,1],[1,2]])
assert.equal(a.witnesses[0].events.length,2)
assert.equal(trial(f=>f.v.sides[1].staff++),null)
assert.equal(trial(f=>f.v.systems[1].bars=[0,2]),null)
assert.equal(trial(f=>f.o.sides[1].readings[0].events=null),null)
assert.equal(trial(f=>f.o.sides[1].readings.push(f.o.sides[1].readings[0])),null)
assert.equal(trial(f=>f.readings.pop()),null)
assert.equal(trial(f=>f.m.vars[1].choices[0].revise=[1]),null)
assert.equal(trial(f=>{
	f.v.sides[0].options.push({ticks:'3',picks:[1]})
	f.o.sides[0].readings.push({option:1,events:[{id:0,pick:1,ticks:'3',onset:'0'}]})
}),null)
