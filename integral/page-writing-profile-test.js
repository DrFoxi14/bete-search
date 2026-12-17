'use strict'
const assert=require('node:assert/strict')
const {profile}=require('./page-writing-profile')
for(let turn=0;turn<4;turn++)for(const mirror of [-1,1]){
	function move(x,y){
		x*=mirror
		for(let i=0;i<turn;i++)[x,y]=[-y,x]
		return [x,y]
	}
	const d=move(1,0),n=move(0,1)
	const rows=[-9,0,9].map((v,i)=>({a:v+32*(n[0]+n[1]),b:0,lineIds:[i]}))
	const im={width:64,height:64,v:new Uint8Array(4096)}
	const nodes=[],edges=[],symbols=[]
	function node(u,v,kind){
		const [x,y]=move(u,v).map(t=>32+t)
		nodes.push({x,y,id:nodes.length,kind,masses:[],pixels:[[x,y]]})
		return nodes.at(-1)
	}
	function edge(a,b,lineIds=[]){
		let {x,y}=a
		const points=[]
		for(;;){
			points.push([x,y])
			im.v[64*y+x]=1
			if(x===b.x&&y===b.y)break
			x+=Math.sign(b.x-x)
			y+=Math.sign(b.y-y)
		}
		edges.push({a:a.id,b:b.id,id:edges.length,points,lineIds})
		return edges.length-1
	}
	const roots=[]
	for(const [id,x] of [-18,0,18].entries()){
		const root=node(x,0,'junction')
		roots.push(root)
		const tips=[[-4,-3-id],[0,3+id],[3,-4]]
		if(id===2)tips.push([5,-2])
		const body=tips.map(([u,v])=>edge(root,node(x+u,v,'end')))
		if(id!==2)symbols.push({id,edges:body,staff:0,kind:'example'})
	}
	const rail=[node(-28,0,'corner'),...roots,node(28,0,'corner')]
	for(let i=1;i<rail.length;i++)edge(rail[i-1],rail[i],[1])
	const input={relations:{symbols,frame:{d,n},staves:[{id:0,rows}]},res:{graph:{nodes,edges}}}
	const before=JSON.stringify(input),a=profile(input,im)
	assert.equal(JSON.stringify(input),before)
	assert.equal(a.claims.length,1)
	assert.equal(a.claims[0].tips.length,4)
	assert.deepEqual(a.claims[0].sources,[0,1])
	assert.equal(profile(input,im,new Set([0])).claims.length,0)
	symbols[1].kind='other'
	assert.equal(profile(input,im).claims.length,0)
	symbols[0].kind='other'
	assert.equal(profile(input,im).claims[0].kind,'other')
	edge(roots[2],roots[2])
	assert.equal(profile(input,im).claims.length,0)
}
