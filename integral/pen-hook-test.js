'use strict'
const assert=require('node:assert/strict')
const {join}=require('./pen-fork-ink')
const {candidates}=require('./pen-hook')
function scene(turn){
	const rotate=([x,y])=>{
		for(let i=0;i<turn;i++)[x,y]=[-y,x]
		return [x,y]
	}
	const point=(x,y)=>rotate([x,y]).map(i=>i+16)
	const im={width:32,height:32,v:new Uint8Array(1024)}
	const ink=([x,y])=>im.v[y*32+x]=1
	const nodes=[[-2,-6],[2,-6],[0,-4],[-4,0],[-10,6],[-13,-6],[12,-6],[-13,0],[12,0],[-13,6],[12,6]].map(([u,w],id)=>{
		const [x,y]=point(u,w)
		return {id,x,y,pixels:[[x,y]],degree:0,masses:id<3?[0]:[],through:[]}
	})
	const edges=[],lines=[]
	for(const [a,b,id] of [[0,5,0],[1,6,0],[2,3,3],[3,4,3],[3,7,1],[3,8,1],[4,9,2],[4,10,2]]){
		const points=[],s=nodes[a],t=nodes[b],n=Math.max(Math.abs(s.x-t.x),Math.abs(s.y-t.y))
		s.degree++
		t.degree++
		for(let j=0;j<=n;j++){
			const p=[s.x+(t.x-s.x)*j/n,s.y+(t.y-s.y)*j/n]
			points.push(p)
			ink(p)
		}
		if(!lines[id])lines[id]={id,points:[]}
		lines[id].points.push(...points)
		edges.push({id:edges.length,a,b,points,lineIds:[id]})
	}
	nodes[3].through=[[2,3],[4,5]]
	nodes[4].through=[[6,7]]
	const runs=[]
	for(let i=-2;i<=2;i++)for(let j=-6;j<=-4;j++){
		const [x,y]=point(i,j)
		runs.push([y,x,x])
		ink([x,y])
	}
	const graph={nodes,edges,masses:[{id:0,nodes:[0,1,2],runs}]}
	const [x,y]=point(0,-5),frame={d:rotate([1,0]),n:rotate([0,1])}
	const relations={frame,staves:[{id:0,rows:[0,1,2].map(k=>({lineIds:[k]}))}],
		heads:[{id:0,x,y,stems:[0],staff:0}],
		stems:[{id:0,heads:[0],lineIds:[3],staff:0,beams:[],beamCount:0,headPoint:point(0,-4),freePoint:point(-10,6)}],
		links:{headStem:[{headId:0,stemId:0}],beamStem:[],accidentalHead:[]},barlines:[],symbols:[],beams:[],beamGroups:[],signals:[]}
	const read=()=>candidates({res:{graph,lines},relations},im)
	assert.equal(read().length,1)
	const original=read()
	nodes[3].through=[[2,4],[3,5]]
	assert.deepEqual(read(),[])
	nodes[3].through=[[2,3],[4,5]]
	relations.staves[0].rows.reverse()
	assert.deepEqual(read(),[])
	relations.staves[0].rows.reverse()
	const [u,w]=point(-7,3)
	im.v[w*32+u]=0
	assert.deepEqual(read(),[])
	const seed=(id,x,y)=>{
		const p=point(x,y)
		ink(p)
		return {id,x:p[0],y:p[1],pixels:[p]}
	}
	const a=seed(0,-1,-3),b=seed(1,1,-3),exit=seed(2,0,1)
	const mass={runs:[]}
	const add=(x,y)=>{
		const p=point(x,y)
		ink(p)
		mass.runs.push([p[1],p[0],p[0]])
	}
	const merged=()=>join(mass,a,b,exit,frame.n,im)
	assert(!merged())
	add(0,-2)
	assert.deepEqual(merged().seeds,[0,1])
	add(0,-3)
	assert(!merged())
	return original
}
for(let turn=1;turn<4;turn++)assert.deepEqual(scene(turn),scene(0))
