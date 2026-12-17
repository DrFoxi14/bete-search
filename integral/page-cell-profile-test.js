'use strict'
const assert=require('node:assert/strict')
const {profile,distinct}=require('./page-cell-profile')
const {project}=require('./score-cell-profile')
const {encode}=require('./ink-paper-circuits')
assert(!distinct([[1],[2,3],[1],[4]]))
assert(distinct([[1,2],[1],[3],[4]]))
for(let turn=0;turn<4;turn++)for(const mirror of [-1,1]){
	function move(x,y){
		x*=mirror
		for(let i=0;i<turn;i++)[x,y]=[-y,x]
		return [x,y]
	}
	const d=move(1,0),n=move(0,1)
	const pt=(u,v)=>{
		const [x,y]=move(u,v)
		return {x:x+48,y:y+48}
	}
	const im={width:97,height:97,v:new Uint8Array(97*97)}
	const g={nodes:[],edges:[],faces:[]}
	const rows=[-9,9].map(v=>({a:v+48*(n[0]+n[1]),b:0}))
	const r={frame:{d,n},staves:[{id:0,rows}],barlines:[],stems:[],heads:[],symbols:[],links:{accidentalHead:[]}}
	const input={relations:r,res:{graph:g}}
	for(const [id,u] of [-26,0,26].entries()){
		const {x,y}=pt(u,0),runs=[]
		for(let j=y-2;j<=y+2;j++){
			for(let i=x-2;i<=x+2;i++)if(Math.abs(i-x)===2||Math.abs(j-y)===2)im.v[97*j+i]=1
			if(Math.abs(j-y)<2)runs.push([j,x-1,x+1])
		}
		const edges=[]
		for(const [a,b] of [[0,1],[0,-1],[1,0],[-1,0]]){
			const root=g.nodes.length,points=[]
			for(let k=2;k<=4+id;k++){
				const p=pt(u+k*a,k*b)
				im.v[97*p.y+p.x]=1
				points.push([p.x,p.y])
			}
			g.nodes.push({...pt(u+2*a,2*b),kind:'junction'},{...pt(u+(4+id)*a,(4+id)*b),kind:'end'})
			edges.push(g.edges.length)
			g.edges.push({id:g.edges.length,a:root,b:root+1,points})
		}
		g.faces.push({id,runs,boundary:{edges,masses:[]}})
		r.heads.push({...pt(u+9,0),staff:0,id,stems:[]})
		if(id!==2){
			r.symbols.push({id,edges,staff:0,kind:'diez'})
			r.links.accidentalHead.push({symbol:id,head:id})
		}
	}
	for(const t of g.nodes)t.pixels=[[t.x,t.y]]
	const encoded=encode(g,im),before=JSON.stringify(input)
	const trial=profile(input,encoded,im)
	assert.deepEqual(trial.claims.map(t=>[t.head,t.kind]),[[2,'diez']])
	const overlay=project(input,trial)
	assert.equal(JSON.stringify(input),before)
	assert.equal(overlay.relations.links.accidentalHead.length,3)
	assert.throws(()=>project(overlay,trial))
	assert.equal(profile(input,encoded,im,new Set([0])).claims.length,0)
	// An unlinked shape needs connected original ink and a linked peer.
	const detached=r.links.accidentalHead.pop()
	assert.equal(profile(input,encoded,im).claims.length,0)
	const {x,y}=pt(0,0)
	const border=[]
	for(let j=y-2;j<=y+2;j++)for(let i=x-2;i<=x+2;i++)if(im.v[j*97+i])border.push([j,i,i])
	g.masses=[{runs:border}]
	r.symbols[1].masses=[0]
	const supported=profile(input,encoded,im)
	assert.deepEqual(supported.shapes.map(t=>t.symbol),[1])
	assert.deepEqual(supported.claims.map(t=>t.head),[2])
	assert.equal(r.links.accidentalHead.length,1)
	const linked=r.links.accidentalHead.pop()
	assert.equal(profile(input,encoded,im).claims.length,0)
	r.links.accidentalHead.push(linked)
	r.symbols[1].kind='becar'
	assert.equal(profile(input,encoded,im).claims.length,0)
	r.links.accidentalHead.push(detached)
	assert.equal(profile(input,encoded,im).claims.length,0)
	r.symbols[0].kind='becar'
	assert.equal(profile(input,encoded,im).claims[0].kind,'becar')
	g.nodes.at(-1).kind='junction'
	assert.equal(profile(input,encoded,im).claims.length,0)
}
