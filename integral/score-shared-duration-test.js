'use strict'
const assert=require('node:assert/strict')
const {resolve}=require('./score-system')
for(const d of [[1,0],[0,1],[-1,0],[0,-1]])for(const staff of [0,1]){
	const heads=[true,false].map((hollow,id)=>({id,staff:id,stems:[3],hollow,x:id+1,y:2-id}))
	const stems=[{id:3,staff,heads:[0,1],beams:[],beamCount:0}]
	const relations={frame:{d},staves:[{id:0},{id:1}],heads,stems,beams:[],signals:[],symbols:[],
		barlines:[-3,3].map((U,id)=>({id,U,staves:[0,1]}))}
	const run=(review=true)=>resolve({relations,res:{graph:{edges:[]}}},true,review)
	const original=JSON.stringify(relations)
	assert.equal(run(false).vars[0].choices.length,0)
	const m=run(),v=m.vars[0]
	assert.equal(m.reconstructed,false)
	assert.deepEqual(v.retained.map(i=>v.choices[i].ticks),[m.unit,2n*m.unit])
	assert.deepEqual(v.choices.map(t=>t.revise),[[0],[1]])
	assert(v.choices.every(t=>t.conditionalStaves.join()==='0,1'))
	assert.deepEqual(new Set(m.open.filter(t=>t.reason==='chord-ownership').map(t=>t.staff)),new Set([0,1]))
	assert(!m.rows.some(t=>t.kind!=='incidence'))
	assert.equal(JSON.stringify(relations),original)
	for(const bad of [[],[4],[3,4]]){
		heads[0].stems=bad
		assert.equal(run().vars[0].choices.length,0)
	}
	heads[0].stems=[3]
	heads[1-staff].staff=99
	assert.equal(run().vars[0].choices.length,0)
}
