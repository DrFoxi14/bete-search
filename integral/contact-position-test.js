'use strict'
const assert=require('node:assert/strict')
const {review}=require('./contact-position')
for(const d of [[1,0],[0,1],[-1,0],[0,-1]])for(const parity of [1,-1]){
	const n=[-d[1]*parity,d[0]*parity],width=41
	const im={width,height:width,v:new Uint8Array(width*width)}
	const xy=(u,v)=>d.map((x,i)=>20+x*u+n[i]*v)
	const index=([x,y])=>x+y*width
	const origin=20*(n[0]+n[1]),lines=[],rows=[]
	for(let i=0;i<5;i++){
		const ids=[]
		for(const side of [-1,1]){
			const points=Array.from({length:12},(_,j)=>xy(side*(j+3),(i-2)*8))
			for(const p of points)im.v[index(p)]=1
			ids.push(lines.length)
			lines.push({id:lines.length,points})
		}
		rows.push({a:origin+(i-2)*8,b:0,lineIds:ids})
	}
	const heads=[],masses=[]
	for(const [id,v] of [-4,4].entries()){
		const [x,y]=xy(0,v)
		heads.push({id,x,y,staff:0,hypothesis:true,stems:[0]})
		const runs=[]
		for(let j=y-1;j<=y+1;j++){
			runs.push([j,x-1,x+1])
			for(let i=x-1;i<=x+1;i++)im.v[index([i,j])]=1
		}
		masses.push({id,x,y,runs,through:[],lobes:[{x,y}]})
	}
	const relations={heads,frame:{d,n},staves:[{id:0,rows}],stems:[{id:0,heads:[0,1]}]}
	const graph={masses,edges:[{lineIds:[2]},{lineIds:[3]}]}
	const run=()=>review({relations,res:{lines,graph}},im)
	const q=run()
	assert.deepEqual(q.heads.map(h=>h.indices),[[3],[5]])
	assert.deepEqual(q.chords[0].deltas,[-2])
	assert(q.conditional&&!q.reconstructed)
	masses[0].through=[[0,1]]
	assert(!run().heads.some(t=>t.head===0&&t.indices.length===1))
	masses[0].through=[]
	heads[0].stems=[]
	assert(!run().chords.length)
	for(const p of lines[2].points)im.v[index(p)]=0
	assert(!run().heads.some(t=>t.head===0&&t.indices.length===1))
	im.v[index(xy(0,4))]=0
	assert(!run().heads.some(t=>t.head===1&&t.indices.length===1))
}
