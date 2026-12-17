'use strict'
const assert=require('node:assert/strict')
const {grid,cycles}=require('./sharp-incidence')
const {review,project}=require('./score-sharp-grid')
for(const d of [[1,0],[0,1],[-1,0],[0,-1]])for(const parity of [1,-1]){
	const n=[-d[1]*parity,d[0]*parity]
	const pt=(u,v)=>({x:24+u*d[0]+v*n[0],y:24+u*d[1]+v*n[1]})
	const im={width:49,height:49,v:new Uint8Array(49*49)}
	const nodes=[],edges=[],masses=[]
	function node(x,y){
		const p=pt(x,y),old=nodes.find(t=>t.x===p.x&&t.y===p.y)
		if(old)return old.id
		const id=nodes.length,kind=Math.abs(x)===5||Math.abs(y)===5?'end':'junction'
		nodes.push({...p,id,kind,pixels:[[p.x,p.y]]})
		return id
	}
	for(const swap of [false,true])for(const offset of [-2,2]){
		const id=edges.length/3,at=i=>swap?node(offset,i):node(i,offset)
		for(const [lo,hi] of [[-5,-2],[-2,2],[2,5]]){
			const a=at(lo),b=at(hi),points=[]
			for(let i=lo;i<=hi;i++){
				const {x,y}=swap?pt(offset,i):pt(i,offset)
				im.v[y*49+x]=1
				points.push([x,y])
			}
			edges.push({id:edges.length,a,b,points,lineIds:[id]})
		}
	}
	const faces=[{id:0,boundary:{edges:[1,4,7,10],masses:[]},runs:[23,24,25].map(y=>[y,23,25])}]
	const graph={nodes,edges,masses,faces}
	const sign={id:0,staff:0,kind:'becar-sau-diez',edges:edges.map(e=>e.id),masses:[]}
	assert.equal(grid(graph,sign).junctions.length,4)
	assert.equal(cycles(graph).length,1)
	assert(!grid(graph,{edges:sign.edges.slice(1)}))
	assert.equal(cycles({...graph,edges:edges.slice(0,-1)}).length,0)
	const rows=[-8,8].map(t=>({a:24*(n[0]+n[1])+t,b:0,lineIds:[]}))
	const r={frame:{d,n},staves:[{id:0,rows}],heads:[{id:0,staff:0,...pt(-12,0),stems:[]},{id:1,staff:0,...pt(12,0),stems:[3]}],
		stems:[{id:3,heads:[1],staff:0}],barlines:[],symbols:[],links:{accidentalHead:[]}}
	const input={res:{graph},relations:r},before=structuredClone(input)
	const trial=review(input,im)
	assert.deepEqual(trial.claims.map(q=>[q.head,q.kind]),[[1,'diez']])
	const next=project(input,trial)
	assert.deepEqual(input,before)
	assert.throws(()=>project(next,trial))
	const bar=pt(9,0)
	for(const b of [{U:bar.x*d[0]+bar.y*d[1]},{x1:bar.x,y1:bar.y,x2:bar.x,y2:bar.y}]){
		r.barlines=[{...b,staves:[0]}]
		assert.equal(review(input,im).claims.length,0)
	}
	r.barlines=[]
	r.heads.push({...pt(12,1),id:2,staff:0,stems:[3]})
	r.stems[0].heads.push(2)
	assert.equal(review(input,im).claims.length,0)
	r.heads.pop()
	r.stems[0].heads.pop()
	r.symbols=[sign]
	r.keyFragments=[{members:[{symbol:0}]}]
	assert.equal(review(input,im).claims.length,0)
	r.keyFragments=[]
	r.links.accidentalHead=[{head:1,symbol:0}]
	assert.equal(review(input,im).claims[0].kind,'diez')
	const {x,y}=pt(0,2)
	im.v[y*49+x]=0
	assert.equal(review(input,im).claims.length,0)
	r.links.accidentalHead=[]
	r.symbols=[]
	assert.equal(review(input,im).claims.length,0)
}
console.log('Sharp grid, ambiguous chord, key, bar, missing ink and stale projection OK')
