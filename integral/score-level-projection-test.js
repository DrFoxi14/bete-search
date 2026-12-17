'use strict'
const assert=require('node:assert/strict')
const {project,apply}=require('./score-level-projection')
function fixture(){
	const r={signals:[],beamGroups:[[8,9]],beams:[{id:7,stems:[8,9]}],
		stems:[8,9].map(id=>({id,heads:[id],beams:[7],beamCount:0,alternatives:[{beamCount:1}]})),
		links:{beamStem:[8,9].map(stemId=>({stemId,beamId:7}))}}
	const vars=[8,9].map(ref=>({kind:'stem',ref,choices:[{count:0},{count:1}]}))
	vars.push({kind:'beam',ref:7,choices:[{take:0},{take:1}]})
	const rows=[0,1].map(id=>({kind:'incidence',target:0n,terms:[{id,values:[0n,1n]},{id:2,values:[0n,-1n]}]}))
	return {r,m:{vars,rows}}
}
const {r,m}=fixture()
const [p]=project(r,m)
assert.equal(p.changes.length,2)
assert(p.conditional)
apply({relations:r},p)
for(const s of r.stems){
	assert(s.hypothesis)
	assert.equal(s.beamCount,1)
	assert(s.alternatives.some(t=>t.beamCount===0))
}
assert.deepEqual(project(r,m),[])
assert.throws(()=>apply({relations:r},p),/Stale/)
for(const mutate of [
	r=>r.links.beamStem.pop(),
	r=>r.beamGroups.push([8]),
	r=>r.stems[0].heads.pop(),
	r=>r.stems[0].alternatives[0].source='steag',
	(r,m)=>m.vars[1].choices[1].revise=[2],
	(r,m)=>m.vars[2].choices[1].omitStem=9,
	(r,m)=>m.rows[1].terms[1].values[1]=0n,
	(r,m)=>m.rows[1].terms.push({id:3,values:[0n]})
]){
	const {r,m}=fixture()
	mutate(r,m)
	assert.deepEqual(project(r,m),[])
}
{
	const {r,m}=fixture()
	r.beamGroups=[[8]]
	const [p]=project(r,m)
	assert.deepEqual(p.seed,[8])
	assert.deepEqual(p.stems,[8,9])
	assert.deepEqual(r.beamGroups,[[8]])
	apply({relations:r},p)
	assert.deepEqual(r.beamGroups,[[8,9]])
}
{
	const {r,m}=fixture()
	r.beamGroups=[[8],[9]]
	assert.deepEqual(project(r,m),[])
}
