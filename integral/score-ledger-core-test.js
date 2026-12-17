'use strict'
const assert=require('node:assert/strict')
const {review,project}=require('./score-ledger-core')
for(const d of [[1,0],[0,1],[-1,0],[0,-1]])for(const shear of [-1,0,1])for(const attached of [false,true]){
	const n=[-d[1],d[0]],frame={d,n},width=81
	const im={width,height:width,v:new Uint8Array(width*width)}
	const xy=([u,v])=>d.map((x,i)=>40+x*(u+shear*v)+n[i]*v)
	const index=([x,y])=>y*width+x
	const origin=40*(n[0]+n[1]),centre=40*(d[0]+d[1])
	const staff={id:1,U0:centre-35,U1:centre+35,rows:[0,1,2,3,4].map(i=>({a:origin+3*i,b:0,lineIds:[]}))}
	const nodes=[],edges=[],lines=[]
	function node(u,v){
		const [x,y]=xy([u,v]),id=nodes.length
		nodes.push({id,x,y,masses:[],pixels:[[x,y]],through:[]})
		return id
	}
	function edge(a,b,line){
		const id=edges.length,A=nodes[a],B=nodes[b],points=[]
		const len=Math.max(Math.abs(A.x-B.x),Math.abs(A.y-B.y))
		for(let i=0;i<=len;i++)points.push([A.x+(B.x-A.x)*i/len,A.y+(B.y-A.y)*i/len])
		for(const p of points)im.v[index(p)]=1
		edges.push({id,a,b,lineIds:[line],points})
		if(!lines[line])lines[line]={id:line,points:[]}
		lines[line].points.push(...points)
		return id
	}
	const v=node(0,-10),left=edge(v,node(-12,-10),0),right=edge(v,node(12,-10),0)
	nodes[v].through.push([left,right])
	edge(v,node(0,-15),1)
	if(attached)edge(v,node(0,5),2)
	const [x,y]=xy([0,-11])
	const h={id:8,x,y,staff:1,stems:[3]}
	const shaft={id:3,heads:[8],staff:1,lineIds:[2],headPoint:xy([0,attached?-10:-5]),freePoint:xy([0,5])}
	const input={res:{graph:{nodes,edges,masses:[]},lines},relations:{frame,staves:[staff],heads:[h],stems:[shaft],symbols:[],unexplained:[]}}
	const run=()=>review(input,im,{claims:[]})
	const trial=run()
	assert.equal(trial.claims.length,1)
	const q=trial.claims[0]
	assert.equal(q.root!==undefined,attached)
	assert.deepEqual(q.pixels,Array.from({length:25},(_,i)=>xy([i-12,-10])))
	const overlay=project(input,trial)
	assert.equal(input.relations.unexplained.length,0)
	assert.deepEqual(overlay.relations.unexplained[0].ledgerHeads,[8])
	for(const u of [-6,0,6]){
		im.v[index(xy([u,-10]))]=0
		assert.equal(run().claims.length,0)
		im.v[index(xy([u,-10]))]=1
	}
	if(attached){
		shaft.heads.push(9)
		input.relations.heads.push({...h,id:9})
		assert.equal(run().claims.length,0)
	}else{
		shaft.freePoint=xy([0,-1])
		assert.equal(run().claims.length,0)
	}
}
