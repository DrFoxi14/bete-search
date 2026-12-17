'use strict'
const assert=require('node:assert/strict')
const {candidates}=require('./pen-system-trace')
const {sampled}=require('./anchor-cycle')
for(const sign of [-1,1])for(const bend of [-1,0,1])for(let turn=0;turn<4;turn++){
	const xy=([u,v])=>{
		let x=u*sign+bend*Math.abs(v),y=v
		for(let i=0;i<turn;i++)[x,y]=[-y,x]
		return [32+x,32+y]
	}
	const ys=[-18,-14,-10,-6,6,10,14]
	const points=ys.map(y=>xy([0,y]))
	const lines=[{id:0,points:sign===1?points:points.slice().reverse()}]
	const nodes=[],edges=[]
	for(const [i,y] of ys.entries()){
		const [x0,y0]=points[i],p=xy([3,y])
		nodes.push({x:x0,y:y0,pixels:[points[i]]},{x:p[0],y:p[1],pixels:[p]})
		lines.push({id:i+1,points:[points[i],p]})
		edges.push({id:edges.length,a:2*i,b:2*i+1,lineIds:[i+1]})
		if(i)edges.push({id:edges.length,a:2*i-2,b:2*i,lineIds:[0]})
	}
	const im={width:64,v:new Uint8Array(64*64)}
	for(const line of lines)for(const [x,y] of sampled(line).points)im.v[Math.round(x)+64*Math.round(y)]=1
	const staves=[0,1].map(id=>({id,rows:[1,2,3,4].map(i=>({lineIds:[i+4*id]}))}))
	const input={res:{lines,graph:{nodes,edges}},relations:{systems:[{id:0,staves:[0,1]}],staves,
		stems:[],beams:[],barlines:[],symbols:[],signals:[]}}
	assert.deepEqual(candidates(input,im).map(q=>q.missing),[['1/3']])
	const blank=im.v.slice()
	const [cx,cy]=xy([sign*bend*6,0])
	blank[cx+64*cy]=0
	assert.equal(candidates(input,{...im,v:blank}).length,0)
	for(const change of [r=>r.stems.push({lineIds:[0]}),r=>r.signals.push({reservedLines:[0]}),
		r=>r.staves[0].rows.reverse(),r=>r.systems=[{staves:[0]},{staves:[1]}]]){
		const copy=structuredClone(input)
		change(copy.relations)
		assert.equal(candidates(copy,im).length,0)
	}
}
