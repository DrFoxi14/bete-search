'use strict'
const assert=require('node:assert/strict')
const {candidates,apply}=require('./pen-rim-owner')
const {sampled}=require('./anchor-cycle')
let count=0
for(const d of [[1,0],[0,1],[-1,0],[0,-1]])for(const shear of [-1,0,1])for(const reverse of [false,true]){
	const n=[-d[1],d[0]],nodes=[],edges=[],im={width:140,height:140,v:new Uint8Array(19600)}
	const point=(u,v)=>[70+u*d[0]+(v+shear*u)*n[0],70+u*d[1]+(v+shear*u)*n[1]]
	const rows=[-20,-10,0,10,20].map(v=>({a:70*(n[0]+n[1]-shear*(d[0]+d[1]))+v,b:shear}))
	for(const [u,v] of [[-5,-3],[6,-3],[5,4],[-6,4],[-5,-14],[5,17]]){
		const [x,y]=point(u,v)
		nodes.push({x,y,pixels:[[x,y]]})
	}
	for(const [a,b] of [[0,1],[1,2],[2,3],[3,0],[0,4],[2,5]]){
		const points=[nodes[a].pixels[0],nodes[b].pixels[0]]
		const e=sampled({id:edges.length,a:reverse?b:a,b:reverse?a:b,points:reverse?points.reverse():points})
		for(const [x,y] of e.points)im.v[Math.round(y)*140+Math.round(x)]=255
		edges.push(e)
	}
	const heads=[[-25,3],[22,0],[23,10]].map(([u,v],id)=>{
		const [x,y]=point(u,v)
		return {id,x,y,staff:0,stems:[id?1:0]}
	})
	const r={frame:{d,n},heads,staves:[{id:0,rows}],barlines:[],keyFragments:[],
		symbols:[{id:0,kind:'becar',staff:0,edges:edges.map(e=>e.id)}],
		stems:[{id:0,staff:0,heads:[0]},{id:1,staff:0,heads:[1,2]}],links:{accidentalHead:[]}}
	const input={res:{graph:{nodes,edges}},relations:r}
	const ps=candidates(input,im)
	assert.deepEqual(ps.map(q=>q.head),[1])
	r.keyFragments.push({members:[{symbol:0}]})
	assert.deepEqual(candidates(input,im),[])
	r.keyFragments.pop()
	r.barlines.push({U:d[0]*70+d[1]*70+12,staves:[0]})
	assert.deepEqual(candidates(input,im),[])
	r.barlines.pop()
	const [x,y]=point(23,1),saved=heads[2]
	heads[2]={...saved,x,y}
	assert.deepEqual(candidates(input,im),[])
	heads[2]=saved
	const prior=heads.shift()
	assert.deepEqual(candidates(input,im),[])
	heads.unshift(prior)
	r.symbols.push({...r.symbols[0],id:1})
	assert.deepEqual(candidates(input,im),[])
	r.symbols.pop()
	apply(input,ps[0])
	assert.deepEqual(candidates(input,im),[])
	assert(r.links.accidentalHead[0].hypothesis)
	count++
}
console.log({count})
