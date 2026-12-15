'use strict'
const assert=require('assert/strict')
const {continuous,families}=require('./beam-sets')
const {status}=require('./group-audit')
const im={width:4,height:4,v:Array(16).fill(1)}
const path=points=>continuous([{a:0,b:1,points}],[{pixels:[]},{pixels:[]}],im)
assert(path([[0,0],[1,1],[2,1]]))
assert(path([[3,0],[2,1],[2,2]]))
assert(!path([[3,0],[0,1]]))
assert(!path([[0,0],[2,2]]))
im.v[5]=0
assert(!path([[0,0],[1,1],[2,1]]))
const root=[1,[1,2,3,4]],left=[2,[1,2]],right=[3,[3,4]]
for(const entries of [[root,left,right],[right,left,root]])
	assert.deepEqual(families(new Map(entries)).map(g=>g.stems),[root[1]])
assert.equal(families(new Map([root,left,[3,[2,3]]])).length,0)
assert.equal(families(new Map([left,right])).length,0)
const group={heads:[1,2],stems:[3,4],beams:[5],hs:[[1,3],[2,4]],sb:[[3,5],[4,5]]}
const trace={heads:[[10,1],[20,2]],stems:[[30,3],[40,4]],stemIds:[3,4],beams:[[50,[5]]]}
const e={headStem:{foundIds:['1:3','2:4']},stemBeam:{foundIds:['3:5','4:5']},beams:{foundIds:[5]}}
const r={heads:[{id:10,stems:[30]},{id:20,stems:[40]}],beamGroups:[[30,40]],
	stems:[30,40].map(id=>({id,heads:[id-20],beams:[50],beamCount:1})),beams:[{id:50,stems:[30,40]}],
	links:{headStem:[30,40].map(stemId=>({stemId,headId:stemId-20})),beamStem:[30,40].map(stemId=>({stemId,beamId:50}))}}
assert(status(group,r,{e,trace}).complete)
for(const corrupt of [
	t=>t.links.beamStem.push({stemId:60,beamId:50}),
	t=>t.links.headStem.push({stemId:60,headId:10}),
	t=>t.stems[0].beamCount++,
	t=>t.beams[0].stems.pop(),
	t=>t.beamGroups.push([40])
]){
	const copy=structuredClone(r)
	corrupt(copy)
	assert(!status(group,copy,{e,trace}).complete)
}
console.log('groups OK')
