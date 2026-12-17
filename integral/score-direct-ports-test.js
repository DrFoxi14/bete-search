'use strict'
const assert=require('node:assert/strict')
const {body,sources}=require('./score-direct-ports')
for(const d of [[1,0],[0,1],[-1,0],[0,-1]])for(const parity of [-1,1]){
	const n=[-d[1]*parity,d[0]*parity]
	const pt=(a,b)=>d.map((v,i)=>6+a*v+b*n[i])
	const im={width:13,height:13,v:new Uint8Array(169)}
	const index=([x,y])=>x+y*im.width
	const nodes=[],edges=[],at=[]
	for(const [u,v] of [[-1,-1],[1,-1],[1,1],[-1,1],[-3,-2],[2,-3],[3,2],[-2,3]]){
		const p=pt(u,v)
		nodes.push({id:nodes.length,kind:nodes.length<4?'junction':'end',pixels:[p]})
		at.push([])
	}
	for(let i=0;i<8;i++){
		const a=i%4,b=i<4?(i+1)%4:i
		const p=nodes[a].pixels[0],q=nodes[b].pixels[0]
		const points=[p,p.map((x,j)=>Math.round((x+q[j])/2)),q]
		for(const t of points)im.v[index(t)]=1
		const e={id:i,a,b,points}
		edges.push(e)
		at[a].push(e)
		at[b].push(e)
	}
	const get=()=>body({nodes,edges},at,{id:5,boundary:{edges:[0,1,2,3],masses:[]}},im)
	const candidate=get()
	assert.equal(candidate.tips.length,4)
	const ref=(id,edge,kind='diez')=>({tips:candidate.tips,edges:[edge],masses:[],signs:[{id,kind}]})
	const a=ref(0,8),b=ref(1,9)
	assert.deepEqual(sources([a,b],candidate),[0,1])
	for(const refs of [[a],[a,ref(1,8)],[a,ref(0,9)],[a,ref(1,0)],[a,b,ref(2,10,'becar')]])
		assert.equal(sources(refs,candidate),undefined)
	im.v[index(edges[5].points[1])]=0
	assert.equal(get(),undefined)
}
