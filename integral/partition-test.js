'use strict'
const assert=require('assert/strict')
const {partition,nested}=require('./beam-partition')
function fixture(){
	const nodes=[[1,1],[2,1],[1,2],[2,2],[3,2]].map(p=>({pixels:[p]}))
	const edge=(a,b,...lineIds)=>({a,b,lineIds,points:[...nodes[a].pixels,...nodes[b].pixels]})
	const all=[edge(0,1,7,10,11),edge(0,2,10),edge(1,3,11),edge(2,3,8),edge(3,4,8)]
	const edges=new Map([7,8,10,11,12].map(i=>[i,all.filter(e=>e.lineIds.includes(i))]))
	const stems=[10,11,12].map((id,i)=>({id,lineId:id,lineIds:[id],heads:[i],beams:[1],beamCount:i===2?1:2}))
	const beams=[{id:1,lineIds:[8,7],stems:[10,11,12]}]
	return {r:{stems,beams},edges,g:{nodes},rows:new Map()}
}
const im={width:5,height:4,v:new Uint8Array(20).fill(1)}
const initial=fixture()
const expected=[{parent:1,parts:[{line:8,stems:[10,11,12]},{line:7,stems:[10,11]}]}]
assert.deepEqual(partition(initial,im),expected)
assert.deepEqual(initial,fixture())
for(const e of new Set([...initial.edges.values()].flat()))[e.a,e.b]=[e.b,e.a]
assert.deepEqual(partition(initial,im),expected)
for(const mutate of [
	c=>c.rows.set(7,'staff'),
	c=>c.edges.set(10,[]),
	c=>c.edges.get(11)[1].a=0,
	c=>c.r.stems[2].beamCount=2,
	c=>c.r.beams.push({id:9,lineIds:[7],stems:[]})
]){
	const c=fixture()
	mutate(c)
	assert.deepEqual(partition(c,im),[])
}
const damaged={...im,v:im.v.slice()}
damaged.v[6]=0
assert.deepEqual(partition(fixture(),damaged),[])
const c=fixture()
c.r.beams[0].lineIds=[8]
c.r.beams.push({id:2,lineIds:[7],stems:[10,11]})
for(const s of c.r.stems.slice(0,2)){s.beams.push(2);s.beamCount=1}
assert.deepEqual(nested(c,im),[{secondary:2,primary:1,stems:[10,11]}])
assert.deepEqual(nested(c,damaged),[])
c.r.beams[0].stems.pop()
assert.deepEqual(nested(c,im),[])
console.log('partition-test OK')
const {enclosed}=require('./beam-pocket')
const nodes=[{pixels:[[1,2]]},{pixels:[[3,2]]}]
const cycle=[1,3].map(y=>({a:0,b:1,points:[[1,y],[2,y],[3,y]]}))
const face={runs:[[2,2,2]]}
const ink={width:5,height:5,v:new Uint8Array(25)}
for(const [x,y] of [...nodes.flatMap(n=>n.pixels),...cycle.flatMap(e=>e.points)])ink.v[5*y+x]=1
assert(enclosed(cycle,nodes,ink,face))
assert(!enclosed([cycle[0]],nodes,ink,face))
assert(!enclosed(cycle,nodes,ink,{runs:[[2,2,3]]}))
ink.v[7]=0
assert(!enclosed(cycle,nodes,ink,face))
