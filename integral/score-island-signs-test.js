'use strict'
const assert=require('node:assert/strict')
const {islands,inspect}=require('./ink-islands')
const {shape,review,project}=require('./score-island-signs')
for(const d of [[1,0],[0,1],[-1,0],[0,-1]])for(const parity of [-1,1]){
	const n=[-d[1]*parity,d[0]*parity],frame={d,n}
	const pt=(a,b)=>d.map((v,i)=>16+a*v+b*n[i])
	const xy=(a,b)=>({x:pt(a,b)[0],y:pt(a,b)[1]})
	const im={width:33,height:33,v:new Uint8Array(33*33)}
	const index=([x,y])=>x+y*im.width
	function draw(coords,pairs){
		im.v.fill(0)
		const nodes=coords.map(([a,b],id)=>({id,...xy(a,b),pixels:[pt(a,b)],
			kind:pairs.filter(t=>t.includes(id)).length===1?'end':'junction'}))
		const edges=pairs.map(([a,b],id)=>{
			const {x,y}=nodes[a],dx=nodes[b].x-x,dy=nodes[b].y-y
			const size=Math.max(Math.abs(dx),Math.abs(dy))
			const points=Array.from({length:size+1},(_,i)=>[x+Math.round(i*dx/size),y+Math.round(i*dy/size)])
			for(const p of points)im.v[index(p)]=1
			return {id,a,b,points,lineIds:[id]}
		})
		return {nodes,edges,masses:[]}
	}
	function check(g){
		const {labels,groups}=islands(g,im)
		assert.equal(groups.length,1)
		const [b]=groups,body=inspect(b,labels,im)
		assert.equal(body.ink.length,b.size)
		return shape(g,b,frame,body.holes)
	}
	const graph=draw([[0,-8],[0,-2],[0,3],[5,-1],[2,4]],[[0,1],[1,2],[1,3],[3,4]])
	assert.equal(check(graph).via,'open-return')
	const rows=[-5,5].map(v=>({a:16*(n[0]+n[1])+v,b:0,lineIds:[]}))
	const h={id:1,staff:0,stems:[2],...xy(10,0)}
	const r={frame,staves:[{id:0,rows}],barlines:[],symbols:[],links:{accidentalHead:[]},
		heads:[{id:0,staff:0,stems:[],...xy(-8,0)},h],stems:[{id:2,staff:0,heads:[1]}]}
	const input={relations:r,res:{graph}}
	const trial=review(input,im)
	assert.equal(trial.claims[0].head,1)
	const next=project(input,trial)
	assert.throws(()=>project(next,trial))
	assert.deepEqual(review(next,im).claims,[])
	rows[0].lineIds=[0]
	assert.deepEqual(review(input,im).claims,[])
	rows[0].lineIds=[]
	im.v[index(pt(0,-5))]=0
	assert.deepEqual(review(input,im).claims,[])
	const loop=[[0,1],[1,2],[2,3],[3,4],[4,1],[3,5]]
	assert.equal(check(draw([[-3,-7],[-3,-3],[3,-3],[3,3],[-3,3],[3,7]],loop)).kind,'becar')
	assert.equal(check(draw([[-3,-7],[-3,-3],[3,0],[-3,3],[0,2],[-3,7]],
		[[0,1],[1,2],[2,4],[4,3],[3,1],[3,5]])).kind,'bemol')
	const joined=draw([[-3,-7],[-3,-3],[3,-3],[3,3],[-3,3],[3,7]],loop)
	const {x,y}=joined.nodes[1]
	joined.masses.push({id:0,nodes:[1],runs:[[y,x,x]]})
	const undecided={id:7,staff:0,kind:'semn-nedecis',edges:loop.map((_,i)=>i),masses:[0]}
	const base={relations:{...r,symbols:[undecided]},res:{graph:joined}}
	const candidate=review(base,im)
	assert.equal(candidate.claims[0].via,'compact')
	assert.equal(candidate.claims[0].reuse,7)
	const projected=project(base,candidate).relations
	assert.equal(projected.symbols.length,1)
	assert.equal(projected.symbols[0].kind,'becar')
	assert.equal(undecided.kind,'semn-nedecis')
	assert.equal(projected.links.accidentalHead[0].symbol,7)
	undecided.edges.pop()
	assert.deepEqual(review(base,im).claims,[])
	assert.throws(()=>project(base,candidate))
	const flat=draw([[-3,-7],[-3,0],[1,-2],[4,0],[1,3],[-3,3]],
		[[0,1],[1,2],[2,3],[3,4],[4,5],[5,1]])
	assert.equal(check(flat).via,'closed-return')
	const enclosed=islands(flat,im)
	im.v[index(pt(0,0))]=1
	assert.equal(inspect(enclosed.groups[0],enclosed.labels,im),undefined)
	const sharp=draw([[0,-3],[0,0],[0,3],[-2,-7],[2,-7],[-6,-1],[6,0],[-6,3],[6,3],[-2,7],[2,7]],
		[[0,1],[1,2],[0,3],[0,4],[1,5],[1,6],[2,7],[2,8],[2,9],[2,10]])
	assert.equal(check(sharp).kind,'diez')
}
// Different stems in one reading column. A shared column alone proves
// neither simultaneity nor which head the sign belongs to.
for(const d of [[1,0],[0,1],[-1,0],[0,-1]]){
	const {owner}=require('./score-sharp-grid')
	const n=[-d[1],d[0]],frame={d,n}
	const xy=(u,v)=>({x:20+u*d[0]+v*n[0],y:20+u*d[1]+v*n[1]})
	const mass=(id,pts)=>({id,runs:pts.map(([u,v])=>{
		const {x,y}=xy(u,v)
		return [y,x,x]
	})})
	const st={id:0,rows:[-10,10].map(v=>({a:20*(n[0]+n[1])+v,b:0}))}
	const heads=[[-5,0],[5,7],[6,2]].map(([u,v],id)=>({id,staff:0,stems:[id],...xy(u,v)}))
	const stems=heads.map(({id})=>({id,staff:0,heads:[id]}))
	const r={frame,heads,stems,links:{accidentalHead:[]},barlines:[]}
	const m=new Map([[1,mass(1,[[5,7],[6,7],[7,7]])],[2,mass(2,[[6,2],[6,1],[6,0],[7,0]])]])
	const test=()=>owner(r,st,[xy(0,0)],[xy(0,-1),xy(0,1)],m,true)
	assert.deepEqual(test(),{head:2,stem:2,staff:0,prior:0,column:[1,2],headInk:2})
	r.barlines.push({U:20*(d[0]+d[1])+3,staves:[0]})
	assert.equal(test(),undefined)
	r.barlines.pop()
	m.set(1,mass(1,[[4,7],[5,7]]))
	assert.equal(test(),undefined)
	m.set(1,mass(1,[[5,7],[6,7],[7,7],...[6,5,4,3,2,1,0].map(v=>[5,v])]))
	assert.equal(test(),undefined)
	m.delete(1)
	assert.equal(test(),undefined)
}
