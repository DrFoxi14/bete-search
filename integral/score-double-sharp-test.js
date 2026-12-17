'use strict'
const assert=require('node:assert/strict')
const {review,project}=require('./score-double-sharp')
const {path}=require('./ink-node-path')
for(const d of [[1,0],[0,1],[-1,0],[0,-1]])for(const parity of [1,-1]){
	const n=[-d[1]*parity,d[0]*parity]
	const pt=(u,v)=>({x:24+u*d[0]+v*n[0],y:24+u*d[1]+v*n[1]})
	const nodes=[[0,0],[-6,-4],[5,-7],[-5,5],[7,5],[-10,5],[12,5]].map(([u,v],id)=>{
		const {x,y}=pt(u,v)
		return {id,x,y,pixels:[[x,y]],kind:id?'end':'junction'}
	})
	const edges=[],im={width:49,height:49,v:new Uint8Array(49*49)}
	function edge(a,b,lineIds=[]){
		const points=[]
		let {x,y}=nodes[a]
		for(;;){
			points.push([x,y])
			im.v[x+y*49]=1
			if(x===nodes[b].x&&y===nodes[b].y)break
			x+=Math.sign(nodes[b].x-x)
			y+=Math.sign(nodes[b].y-y)
		}
		edges.push({id:edges.length,a,b,lineIds,points})
	}
	for(const i of [1,2,3,4])edge(0,i)
	const rows=[-5,5].map(v=>({a:24*(n[0]+n[1])+v,b:0,lineIds:[v]}))
	const r={frame:{d,n},staves:[{id:0,rows}],barlines:[],symbols:[],links:{accidentalHead:[]},
		heads:[{id:0,staff:0,stems:[],...pt(-14,0)},{id:1,staff:0,stems:[2],...pt(16,0)}],
		stems:[{id:2,heads:[1],staff:0}]}
	const input={res:{graph:{nodes,edges}},relations:r}
	const run=()=>review(input,im)
	const trial=run()
	assert.deepEqual(trial.claims.map(t=>t.head),[1])
	const next=project(input,trial)
	assert.equal(r.symbols.length,0)
	assert.equal(next.relations.symbols[0].kind,'dublu-diez')
	assert.throws(()=>project(next,trial))
	r.heads.push({...pt(16,1),id:2,staff:0,stems:[2]})
	r.stems[0].heads.push(2)
	assert.equal(run().claims.length,0)
	r.heads.pop()
	r.stems[0].heads.pop()
	nodes[3].kind=nodes[4].kind='junction'
	edge(5,3,[5])
	edge(3,4,[5])
	edge(4,6,[5])
	assert.equal(run().claims[0].contacts.length,2)
	edges.at(-1).lineIds=[]
	assert.equal(run().claims.length,0)
	edges.at(-1).lineIds=[5]
	const e=edges[0]
	const [x,y]=e.points.at(-1)
	const alternate=pt(-7,-4)
	e.points[e.points.length-1]=[alternate.x,alternate.y]
	assert(!im.v[alternate.y*49+alternate.x])
	assert(path(e,nodes,im))
	im.v[y*49+x]=0
	assert(!path(e,nodes,im))
	assert.equal(run().claims.length,0)
}
console.log('Deformed crosses, shared row, ambiguous chord and endpoint ink OK')
