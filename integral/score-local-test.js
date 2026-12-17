'use strict'
const assert=require('node:assert/strict')
const {local,synchronize}=require('./score-local')
const event=(x,times)=>({staff:0,kind:'stem',lo:x,hi:x,retained:times.map((_,i)=>i),choices:times.map(t=>({ticks:String(t)}))})
const r={staves:[{id:0}],barlines:[0,1,2].map(id=>({id,U:id*10,staves:[0]}))}
const m={vars:[event(1,[2]),event(5,[2]),event(11,[2])],unit:'2',open:[],rows:[],independent:[0,1,2].map(i=>({ids:[i],rows:[]}))}
const trial=local(r,m)
assert.equal(trial.reconstructed,false)
assert.deepEqual(trial.uniform[0].ticks,[])
assert.deepEqual(trial.uniform[0].requests,[{id:0,target:'2',deltas:['-2']},{id:1,target:'4',deltas:['2']}])
assert.equal(trial.polyphony.trials.length,1)
assert.equal(trial.polyphony.trials[0].witnesses[0].voices.length,2)
assert.deepEqual(trial.sides[0].readings[0].events.map(t=>t.onset),['0','2'])
m.vars[2]=event(11,[2,4])
assert.deepEqual(local(r,m).uniform[0].ticks,['4'])
assert.equal(local(r,m).sides[1].options.length,2)
m.open.push({reason:'ownership',staff:0,range:[3,4]})
assert.equal(local(r,m).sides.length,1)
m.open=[]
m.independent=[{ids:[0,2],rows:[]},{ids:[1],rows:[]}]
assert(local(r,m).blocked.every(t=>t.reasons.includes('external-contact')))
const sides=[[1,2],[2,3],[2,3]].map((values,i)=>({ids:[i],bars:i===2?[1,2]:[0,1],options:values.map(t=>({ticks:String(t)}))}))
assert.deepEqual(synchronize(sides,[[1,2]]).uniform[0].ticks,['2'])
sides[2].ids=[0]
assert.throws(()=>synchronize(sides,[]),/Shared incidence/)
console.log('Local order, duration constraints and voice alternatives passed')
{
	const staves=[{id:0},{id:1}],barlines=[0,1].map(id=>({id,U:id*10,staves:[0,1]}))
	const heads=[{id:9,staves:[0,1],stems:[],hypothesis:true,source:'pen-whole-contour'}]
	const model={unit:'2',vars:[event(2,[1]),event(8,[3])],independent:[0,1].map(i=>({ids:[i],rows:[]})),
		open:staves.map(({id})=>({reason:'head-ownership',staff:id,ref:9,range:[5,5]}))}
	const result=local({staves,barlines,heads},model)
	assert.equal(result.contours.unresolved.sides.length,0)
	assert.equal(result.contours.unresolved.blocked.length,2)
	assert.equal(result.sides.length,1)
	const {choices}=result.contours.domains[0]
	assert.deepEqual(choices.map(t=>t.staff),[null,0,1])
	assert.deepEqual(choices[1].placements,[{option:0,index:1,onset:'1',total:'12'}])
	assert.deepEqual(choices[2].placements,[{option:null,index:0,onset:'0',total:'8'}])
	model.open.push({reason:'other',ref:9,staff:0,range:[2,2]})
	assert.equal(local({staves,barlines,heads},model).sides.length,0)
	assert.equal(model.open.length,3)
	assert.throws(()=>local({staves,barlines,heads},{...model,open:[]}),/Missing contour ownership/)
}
{
	const staves=[{id:0}],barlines=[0,1,2,3].map(id=>({id,U:id*10,staves:[0]}))
	const heads=[{id:7,staves:[0],stems:[],hypothesis:true,source:'pen-row-contour'}]
	const model={unit:'2',vars:[event(2,[1,8]),event(24,[8,9])],independent:[0,1].map(i=>({ids:[i],rows:[]})),
		open:[{reason:'head-ownership',staff:0,ref:7,range:[15,15]}]}
	const run=()=>local({staves,barlines,heads},model).contours.adjacency.trials[0]
	assert.equal(run().status,'compatible')
	assert.deepEqual(run().support[0].witnesses.map(w=>w.options),[[1],[0]])
	model.vars[1]=event(24,[9])
	assert.equal(run().status,'conflict')
	model.open.push({reason:'ownership',staff:0,ref:8,range:[24,24]})
	assert.equal(run().status,'compatible')
	model.open.push({reason:'ownership',staff:0,ref:9,range:[2,2]})
	assert.equal(run().status,'no-neighbor')
}
{
	const staves=[{id:0}],barlines=[0,1,2].map(id=>({id,U:id*10,staves:[0],hypothesis:id===1}))
	const heads=[{id:7,staves:[0],stems:[],hypothesis:true,source:'pen-space-contour'}]
	const stem={id:9,staff:0,x1:0,x2:0,y1:13,y2:17,heads:[],beams:[]}
	const r={staves,barlines,heads,stems:[stem],frame:{d:[0,1]},signals:[{source:'pen-bar-choice',staff:0,bar:1}]}
	const model={unit:'2',vars:[],independent:[],open:[{reason:'head-ownership',staff:0,ref:7,range:[5,5]},
		{reason:'bar-or-note',staff:0,ref:1,range:[9,11]},
		...['unplaced','chord-ownership'].map(reason=>({reason,staff:0,ref:9,range:null}))]}
	const run=()=>{
		const result=local(r,model)
		assert(result.contours.unresolved.blocked.length)
		assert.equal(result.sides.length,0)
		return result.contours.domains[0].choices[1]
	}
	assert.deepEqual(run().assumptions,[{reason:'separator',bar:1},{reason:'unplaced-stem-stays-in-its-interval',stem:9,bars:[1,2]}])
	assert.equal(run().placements[0].total,'8')
	for(const y of [5,10,20,21,NaN]){
		stem.y1=y
		assert.deepEqual(run().placements,[])
	}
	stem.y1=13
	stem.beams=[4]
	assert.deepEqual(run().placements,[])
	stem.beams=[]
	r.signals=[]
	assert.deepEqual(run().placements,[])
}
