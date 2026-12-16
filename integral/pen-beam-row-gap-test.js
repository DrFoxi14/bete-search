'use strict'
const assert=require('node:assert/strict')
const {sampled}=require('./anchor-cycle')
const {candidates,apply}=require('./pen-beam-row-gap')
let cases=0
for(const sign of [-1,1])for(const reverse of [false,true])for(const lean of [-1,0,1])for(let turn=0;turn<4;turn++){
	const im={width:96,height:96,v:new Uint8Array(96*96)}
	const d=[[1,0],[0,1],[-1,0],[0,-1]][turn].map(t=>sign*t)
	const nodes=[],edges=[]
	const xy=i=>nodes[i].pixels[0]
	function node(x,y){
		x+=lean*Math.floor(y/5)
		for(let i=0;i<turn;i++)[x,y]=[95-y,x]
		const id=nodes.length
		nodes.push({id,x,y,pixels:[[x,y]],through:[],masses:[]})
		return id
	}
	function edge(a,b,line){
		if(reverse)[a,b]=[b,a]
		const e=sampled({id:edges.length,a,b,lineIds:[line],points:[xy(a),xy(b)]})
		for(const [x,y] of e.points)im.v[Math.round(y)*im.width+Math.round(x)]=255
		edges.push(e)
	}
	const a=node(18,42),b=node(39,44),end=node(60,47),c=node(61,37)
	edge(a,b,0)
	edge(b,end,0)
	edge(end,node(79,45),1)
	nodes[b].through=[[0,1]]
	const stems=[a,b,c].map((v,id)=>{
		const h=node(20+id*20,13)
		edge(v,h,2+id)
		return {id,staff:0,freePoint:xy(v),headPoint:xy(h),heads:[id],beams:id===2?[]:[0],beamCount:id===2?0:1}
	})
	const heads=stems.map(s=>({id:s.id,stems:[s.id],staff:0}))
	const r={frame:{d},staves:[{id:0,rows:[{lineIds:[0,1]}]}],heads,stems,beams:[{id:0,stems:[0,1]}],barlines:[],signals:[]}
	const input={relations:r,res:{lines:[],graph:{nodes,edges}}}
	const ps=candidates(input,im)
	assert.equal(ps.length,1)
	const [p]=ps
	assert.equal(p.stems[0],2)
	const U=i=>xy(i).reduce((s,x,j)=>s+x*d[j],0)
	r.barlines.push({U:(U(b)+U(c))/2,staves:[0]})
	assert.deepEqual(candidates(input,im),[])
	r.barlines.pop()
	nodes[b].through=[]
	assert.deepEqual(candidates(input,im),[])
	nodes[b].through=[[0,1]]
	const filled=structuredClone(im)
	for(const [x,y] of p.contacts[0].paper)filled.v[Math.round(y)*im.width+Math.round(x)]=255
	assert.deepEqual(candidates(input,filled),[])
	apply(input,p)
	assert.deepEqual(candidates(input,im),[])
	assert.deepEqual(stems[2].beams,[])
	assert.equal(heads[2].duration,null)
	cases++
}
console.log({cases})
