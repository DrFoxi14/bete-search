'use strict'
const assert=require('node:assert/strict')
const {candidates,apply}=require('./pen-row-contact')
for(const flip of [true,false]){
	const xy=x=>flip?[1,x]:[x,1]
	const nodes=[0,2,4,6,8].map((x,id)=>{
		const [u,v]=xy(x)
		return {id,x:u,y:v,pixels:[[u,v]]}
	})
	const edges=[[1],[1,2],[3],[2]].map((lineIds,i)=>({id:i,a:i,b:i+1,lineIds,points:[xy(i*2),xy(i*2+1),xy(i*2+2)]}))
	const lines=[1,2,3].map(id=>({id,points:edges.filter(e=>e.lineIds.includes(id)).flatMap(e=>e.points)}))
	const stems=[0,1].map(id=>({id,staff:0,heads:[id],beams:[0],beamCount:1,lineIds:[id?3:4],freePoint:xy(id?6:0)}))
	const r={stems,beams:[{id:0,lineIds:[1],stems:[0,1]}],staves:[{id:0,rows:[{lineIds:[2]}]}],signals:[]}
	const a={res:{lines,graph:{nodes,edges}},relations:r},im={width:9,height:9,v:Array(81).fill(1)}
	const ps=candidates(a,im)
	assert.equal(ps.length,1)
	assert.equal(ps[0].stem,1)
	for(const id of [1,3]){
		edges[id].lineIds=edges[id].lineIds.filter(k=>k!==2)
		assert.deepEqual(candidates(a,im),[])
		edges[id].lineIds.push(2)
	}
	const [x,y]=xy(3)
	im.v[x+y*9]=0
	assert.deepEqual(candidates(a,im),[])
	im.v[x+y*9]=1
	apply(a,ps[0])
	assert.deepEqual(candidates(a,im),[])
	assert.equal(r.beams[0].optionalContact,1)
	assert.deepEqual(stems.map(s=>s.beamCount),[1,1])
}
