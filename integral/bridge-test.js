'use strict'
const assert=require('assert/strict')
const {includeStem}=require('./group-members')
const {terminals,closure}=require('./bridge-closure')
const im={width:6,height:4,v:new Uint8Array(24).fill(1)}
const signal={kind:'punte-deschisă',stems:[0,1],near:[2]}
function fixture(){
	const nodes=[[1,1],[2,1],[3,1],[4,1],[4,2]].map(([x,y])=>({x,y,pixels:[[x,y]]}))
	const edge=(id,a,b,lineIds)=>({id,a,b,lineIds,points:[...nodes[a].pixels,...nodes[b].pixels]})
	const es=[edge(0,0,1,[5,6]),edge(1,1,2,[5,7]),edge(2,2,3,[5,8]),edge(3,3,4,[8])]
	const edges=new Map([5,6,7,8].map(i=>[i,es.filter(e=>e.lineIds.includes(i))]))
	const stems=[0,1,2].map(id=>({id,heads:[id],beams:id===2?[]:[4],lineIds:[id+6],staff:0}))
	Object.assign(stems[2],{headPoint:[4,2],freePoint:[4,1]})
	const heads=stems.map(({id})=>({id,x:id,y:2,hollow:false}))
	const r={stems,heads,signals:[],beams:[{id:4,lineIds:[5],stems:[0,1]}],beamGroups:[[0,1]],frame:{d:[1,0]}}
	return {g:{nodes},edges,r,rows:new Map(),isolated:[stems[2]]}
}
const ctx=fixture(),{r}=ctx
assert.deepEqual(terminals(ctx,im),[{stem:2,beam:4,node:3,edge:2}])
assert(!closure(ctx,im,signal))
for(const mutate of [
	c=>c.rows.set(5,'staff'),
	c=>c.r.stems[2].headPoint=[1,1],
	c=>c.r.beams.push({...c.r.beams[0],id:9}),
	c=>c.r.signals.push({kind:'steag-ambiguu',stems:[2]}),
	c=>c.r.beamGroups.push([1,4])
]){
	const c=fixture()
	mutate(c)
	assert.deepEqual(terminals(c,im),[])
}
r.beams[0].stems.push(2)
r.stems[2].beams.push(4)
includeStem(r,r.beams[0],2)
includeStem(r,r.beams[0],2)
assert.deepEqual(r.beamGroups,[[0,1,2]])
const proof=closure(ctx,im,signal)
assert.deepEqual(proof.contacts.map(t=>t.edges),[[0],[1],[2]])
assert(!closure(ctx,im,{...signal,near:[2,3]}))
const broken={...im,v:im.v.slice()}
broken.v[8]=0
assert(!closure(ctx,broken,signal))
assert.deepEqual(terminals(fixture(),broken),[])
r.stems[2].lineIds=[7]
assert(!closure(ctx,im,signal))
console.log('bridge-test OK')
