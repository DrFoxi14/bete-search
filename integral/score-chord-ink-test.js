'use strict'
const assert=require('node:assert/strict')
const {encode}=require('./ink-paper-circuits')
const {search}=require('./chord-ink-search')
for(const d of [[1,0],[0,1],[-1,0],[0,-1]])for(const parity of [-1,1]){
	const n=[-d[1]*parity,d[0]*parity],w=49
	const pt=(u,v)=>({x:24+u*d[0]+v*n[0],y:24+u*d[1]+v*n[1]})
	const im={width:w,height:w,v:new Uint8Array(w*w)}
	const pixel=(u,v)=>{
		const {x,y}=pt(u,v)
		im.v[x+y*w]=1
		return [y,x,x]
	}
	const faces=[]
	for(const dir of [-1,1]){
		const runs=[]
		for(let u=-2;u<=2;u++)for(let v=0;v<=4;v++){
			const {x,y}=pt(u,v*dir)
			if(Math.abs(u)===2||v===0||v===4)pixel(u,v*dir)
			else runs.push([y,x,x])
		}
		const spans=[...new Set(runs.map(t=>t[0]))].map(y=>{
			const xs=runs.filter(t=>t[0]===y).map(t=>t[1])
			return [y,Math.min(...xs),Math.max(...xs)]
		})
		faces.push({id:faces.length,runs:spans,boundary:{edges:[0],masses:[]}})
	}
	const graph={faces,masses:[{id:0,runs:[-2,-1,0].map(v=>pixel(10,v))}]}
	const paper=encode(graph,im)
	const rows=[-5,5].map(v=>({a:24*(n[0]+n[1])+v,b:0}))
	const h={...pt(10,0),staff:0,id:1,stems:[2]}
	const r={frame:{d,n},heads:[h],staves:[{id:0,rows}],barlines:[],stems:[{id:2,staff:0,heads:[1]}]}
	const run=()=>search({res:{graph},relations:r},paper,w,im)
	assert.equal(run().base.length,0)
	assert.deepEqual(run().extra.map(q=>[q.faces,q.via]),[[[0],'ink'],[[0,1],'joint']])
	r.heads.push({...h,id:3,...pt(10,-1)})
	assert.deepEqual(run().extra.map(q=>q.via),['joint'])
	r.heads.pop()
	const bar=u=>({staves:[0],x1:pt(u,-6).x,y1:pt(u,-6).y,x2:pt(u,6).x,y2:pt(u,6).y})
	r.barlines=[bar(5)]
	assert.equal(run().extra.length,0)
	r.barlines=[bar(-8)]
	assert.equal(run().extra.length,2)
	const {x,y}=pt(10,-1)
	im.v[x+y*w]=0
	assert.deepEqual(run().extra.map(q=>q.via),['joint'])
	r.stems[0].heads=[]
	assert.equal(run().extra.length,0)
}
console.log('Split faces, unique ink, reciprocal stems, bars and rotated frames OK')
