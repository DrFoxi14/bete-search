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
const {sealed,band}=require('./contact-position')
const im={width:9,height:9,v:new Uint8Array(81).fill(1)}
const face={id:6,runs:[[3,3,5],[4,3,5],[5,3,5]]}
for(const [y,x,z] of face.runs)for(let i=x;i<=z;i++)im.v[y*9+i]=0
const ranges=new Map([0,1].map(id=>[id,{left:{u:1},right:{u:7}}]))
const rows=[{a:2,b:0,lineIds:[0]},{a:6,b:0,lineIds:[1]}]
const query=(x,y)=>band({x,y},rows,ranges,[face],im,p=>p[0],p=>p[1])
assert(sealed(face,im))
assert.equal(query(4,4).face,6)
assert.equal(query(2,4).kind,'ink')
assert.equal(query(4,6),undefined)
assert.equal(query(4,7),undefined)
im.v[9*4+2]=0
assert.equal(query(4,4),undefined)
ranges.delete(0)
assert.equal(query(6,4),undefined)
