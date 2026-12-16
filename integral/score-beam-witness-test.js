'use strict'
const assert=require('node:assert/strict')
const {sampled}=require('./anchor-cycle')
const {candidates,apply,forced}=require('./score-beam-witness')
const group=require('./score-group-fill')
let cases=0
for(const reverse of [false,true])for(const lean of [-1,0,1])for(let turn=0;turn<4;turn++){
	const im={width:80,height:80,v:new Uint8Array(6400)},nodes=[],edges=[]
	function node(x,y){
		x+=lean*Math.floor(y/5)
		for(let i=0;i<turn;i++)[x,y]=[79-y,x]
		const id=nodes.length
		nodes.push({id,x,y,pixels:[[x,y]]})
		return id
	}
	const xy=i=>nodes[i].pixels[0]
	function edge(a,b,line){
		if(reverse)[a,b]=[b,a]
		const e=sampled({id:edges.length,a,b,lineIds:[line],points:[xy(a),xy(b)]})
		for(const [x,y] of e.points)im.v[Math.round(y)*80+Math.round(x)]=255
		edges.push(e)
	}
	const a=node(18,55),b=node(21,27),c=node(41,16),d=node(51,48),e=node(30,18)
	edge(a,b,0)
	edge(c,d,1)
	edge(b,e,2)
	edge(e,c,2)
	const heads=[a,d].map((j,id)=>({id,x:nodes[j].x,y:nodes[j].y,staff:0,hollow:!id,stems:[id]}))
	const stems=[a,d].map((j,id)=>({id,staff:0,lineIds:[id],heads:[id],headPoint:xy(j),freePoint:xy(id?c:b),beams:[0],beamCount:1}))
	const links={beamStem:stems.map(s=>({beamId:0,stemId:s.id})),headStem:stems.map(s=>({stemId:s.id,headId:s.id,hollow:!s.id}))}
	const r={frame:{d:[[1,0],[0,1],[-1,0],[0,-1]][turn]},staves:[],barlines:[],symbols:[],signals:[],links,heads,stems,beams:[{id:0,stems:[0,1],lineIds:[2]}]}
	const input={res:{lines:[],graph:{nodes,edges}},relations:r}
	const trial=structuredClone(input)
	for(const h of trial.relations.heads){
		h.hollow=null
		h.alternatives=[{fill:'unresolved'},{source:'preserved'}]
	}
	const proposed=group.candidates(trial,im)
	assert.equal(proposed.length,2)
	for(const p of proposed)assert.equal(p.proofs[0].witnesses.length,4)
	const optional=structuredClone(trial)
	for(const s of optional.relations.stems)s.alternatives=[{beamCount:0}]
	assert.deepEqual(group.candidates(optional,im),[])
	const broken=structuredClone(trial)
	broken.relations.links.beamStem.pop()
	assert.deepEqual(group.candidates(broken,im),[])
	const projected=structuredClone(trial)
	for(const p of proposed)group.apply(projected,p)
	for(const h of projected.relations.heads){
		assert.equal(h.hollow,false)
		assert.equal(h.duration,null)
		assert.deepEqual(h.alternatives,[{source:'preserved'}])
	}
	assert.deepEqual(group.candidates(projected,im),[])
	const result=candidates(input,im)
	assert.equal(result.length,1)
	stems[1].alternatives=[{beamCount:0}]
	assert.deepEqual(candidates(input,im),[])
	delete stems[1].alternatives
	r.beams[0].optionalRung=0
	assert.deepEqual(candidates(input,im),[])
	delete r.beams[0].optionalRung
	const [x,y]=xy(e)
	im.v[y*80+x]=0
	assert.deepEqual(group.candidates(trial,im),[])
	assert.deepEqual(candidates(input,im),[])
	im.v[y*80+x]=255
	const prior=structuredClone(heads[0])
	apply(input,result[0])
	assert.deepEqual(r.signals.at(-1).prior.heads,[prior])
	assert.equal(heads[0].hollow,false)
	assert.equal(heads[0].duration,null)
	assert.deepEqual(candidates(input,im),[])
	cases++
}
// Contradictory peers and optional contacts do not establish a fill.
const vars=[{kind:'stem',ref:1,choices:[{}]},{kind:'beam',ref:2,choices:[{take:0},{take:1}]}]
const row={kind:'incidence',stem:1,target:0n,terms:[{id:0,values:[2n]},{id:1,values:[0n,-1n]}]}
const p={stem:0,peer:1,beam:2}
assert.equal(forced({vars,rows:[row]},p),undefined)
row.terms[0].values=[1n]
assert.deepEqual(forced({vars,rows:[row]},p).support,[1])
vars[1].choices[1].omitStem=0
assert.equal(forced({vars,rows:[row]},p),undefined)
console.log({cases})
