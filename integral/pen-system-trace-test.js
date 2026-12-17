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
for(let turn=0;turn<4;turn++)for(const sign of [-1,1]){
	const xy=(u,v)=>{
		let x=u*sign,y=v
		for(let i=0;i<turn;i++)[x,y]=[-y,x]
		return [16+x,16+y]
	}
	const [dx,dy]=xy(sign,0)
	const d=[dx-16,dy-16]
	const pts=[-8,-4,4,8].map(v=>xy(0,v))
	const nodes=pts.map(([x,y])=>({x,y,pixels:[[x,y]]}))
	const lines=[{id:0,points:pts}]
	const edges=[]
	for(const [i,p] of pts.entries()){
		const q=xy(i<2?-6:6,[-8,-4,4,8][i])
		nodes.push({x:q[0],y:q[1],pixels:[q]})
		lines.push({id:i+1,points:[p,q]})
		edges.push({id:edges.length,a:i,b:i+4,lineIds:[0,i+1,10+i]})
		if(i)edges.push({id:edges.length,a:i-1,b:i,lineIds:[0]})
	}
	const im={width:32,v:new Uint8Array(32*32)}
	for(const line of lines)for(const [x,y] of sampled(line).points)im.v[y*im.width+x]=1
	const center=16*(d[0]+d[1])
	const barlines=[-1,1].map((k,id)=>({id,U:center+k*9,staves:[0]}))
	const input={res:{lines,graph:{nodes,edges}},relations:{systems:[{id:0,staves:[0]}],frame:{d},
		staves:[{id:0,rows:[1,2,5,3,4].map(i=>({lineIds:[i]}))}],heads:[],stems:[],beams:[],barlines,symbols:[],signals:[]}}
	assert.deepEqual(candidates(input,im).map(q=>[q.missing,q.bracketingBars]),[[['0/2'],[0,1]]])
	for(const change of [r=>r.barlines.shift(),r=>r.barlines.pop(),r=>r.barlines[1].staves=[1],
		r=>r.barlines[0].U=center,r=>r.barlines[0].U=center+2,r=>r.staves[0].rows.splice(1,3,...r.staves[0].rows.slice(1,4).reverse())]){
		const copy=structuredClone(input)
		change(copy.relations)
		assert.equal(candidates(copy,im).length,0)
	}
}
