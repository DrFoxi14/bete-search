'use strict'
const assert=require('node:assert/strict')
const {forSigns}=require('./beam-head-staff')
const r={
	staves:[{id:0},{id:1}],
	stems:[0,1,2].map(id=>({id,staff:1,heads:[id],beams:[[0],[0,1],[1]][id]})),
	heads:[0,1,2].map(id=>({id,staff:0,stems:[id]})),
	beams:[{id:0,stems:[0,1]},{id:1,stems:[1,2]}]
}
const {view,evidence}=forSigns(r)
assert.equal(evidence.size,3)
assert.deepEqual(evidence.get(0),{staff:0,stems:[0,1,2],beams:[0,1],heads:[0,1,2]})
assert(view.stems.every(s=>s.staff===0))
assert(r.stems.every(s=>s.staff===1))
for(const change of [
	t=>t.heads[2].staff=1,
	t=>t.stems[2].heads=[],
	t=>t.heads[2].stems.push(0),
	t=>t.beams[1].stems.pop(),
	t=>t.stems[1].beams.pop(),
	t=>t.beams[1].stems.push(3),
	t=>t.heads[1].stems=[]
]){
	const broken=structuredClone(r)
	change(broken)
	assert.equal(forSigns(broken).evidence.size,0)
}
