'use strict'
const assert=require('node:assert/strict')
const {encode}=require('./ink-paper-circuits')
const {review}=require('./page-split-cells')
const {search}=require('./paper-chord-search')
for(let turn=0;turn<4;turn++)for(const mirror of [-1,1]){
	function move(x,y){
		x*=mirror
		for(let i=0;i<turn;i++)[x,y]=[-y,x]
		return [x,y]
	}
	const d=move(1,0),n=move(0,1)
	const pt=(u,v)=>{
		const [x,y]=move(u,v)
		return {x:x+16,y:y+16}
	}
	const im={width:33,height:33,v:new Uint8Array(33*33)}
	const g={nodes:[],edges:[],faces:[],masses:[]}
	function node(u,v,kind='junction'){
		const p=pt(u,v)
		g.nodes.push({...p,kind,pixels:[[p.x,p.y]]})
		return g.nodes.length-1
	}
	function edge(a,b){
		let {x,y}=g.nodes[a]
		const points=[]
		for(;;){
			points.push([x,y])
			im.v[33*y+x]=1
			if(x===g.nodes[b].x&&y===g.nodes[b].y)break
			x+=Math.sign(g.nodes[b].x-x)
			y+=Math.sign(g.nodes[b].y-y)
		}
		g.edges.push({a,b,points,id:g.edges.length})
		return g.edges.length-1
	}
	const l=node(-2,0),r=node(2,0),common=edge(l,r)
	edge(l,node(-6,0,'end'))
	edge(r,node(6,0,'end'))
	for(const sign of [-1,1]){
		const a=node(-2,sign*4),b=node(2,sign*4)
		const edges=[common,edge(l,a),edge(a,b),edge(b,r)]
		edge(a,node(-2,sign*7,'end'))
		const {x,y}=pt(0,sign*2)
		const runs=[-1,0,1].map(j=>[y+j,x-1,x+1])
		g.faces.push({id:g.faces.length,runs,boundary:{edges,masses:[]}})
	}
	const rows=[-8,8].map(v=>({a:v+16*(n[0]+n[1]),b:0}))
	const relations={frame:{d,n},staves:[{id:0,rows}],barlines:[],stems:[],symbols:[],
		heads:[{...pt(9,0),staff:0,id:0,stems:[]}],links:{accidentalHead:[]}}
	const encoded=encode(g,im),input={res:{graph:g},relations}
	const refs=[{kind:'diez',symbol:7,edges:[20]}],shapes=[{kind:'diez',symbol:8,edges:[21]}]
	const run=()=>review(input,encoded,im,{refs,shapes})
	assert.equal(search(relations,encoded,33).queries.length,0)
	assert.deepEqual(run().claims.map(q=>q.faces),[[0,1]])
	assert.equal(review(input,encoded,im,{refs:[],shapes}).claims.length,0)
	assert.equal(review(input,encoded,im,{refs,shapes:[]}).claims.length,0)
	shapes[0].kind='becar'
	assert.equal(run().claims.length,0)
	shapes[0].kind='diez'
	relations.links.accidentalHead.push({head:0})
	assert.equal(run().claims.length,0)
	relations.links.accidentalHead.pop()
	g.faces[1].boundary.edges.shift()
	assert.equal(run().claims.length,0)
}
