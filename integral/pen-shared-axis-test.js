'use strict'
const assert=require('node:assert/strict')
const {candidates,apply}=require('./pen-shared-axis')
const {sampled}=require('./anchor-cycle')
let cases=0
for(const reverse of [false,true])for(const lean of [-1,0,1])for(let turn=0;turn<4;turn++){
	const im={width:80,height:80,v:new Uint8Array(6400)},nodes=[],edges=[],unexplained=[]
	const d=[[1,0],[0,1],[-1,0],[0,-1]][turn],n=[-d[1],d[0]]
	const point=(x,y)=>{
		x+=lean*Math.floor(y/3)
		for(let i=0;i<turn;i++)[x,y]=[79-y,x]
		return [x,y]
	}
	const rows=[4,8,12,16,20].map((y,i)=>{
		const [x0,y0]=point(32,y)
		return {a:x0*n[0]+y0*n[1],b:0,lineIds:[i]}
	})
	function node(x,y){
		const p=point(x,y),id=nodes.length
		nodes.push({id,x:p[0],y:p[1],pixels:[p],through:[],masses:[]})
		return id
	}
	function edge(a,b,line){
		if(reverse)[a,b]=[b,a]
		const id=edges.length
		const e=sampled({id,a,b,lineIds:[line??id+10],points:[a,b].map(i=>nodes[i].pixels[0])})
		for(const [x,y] of e.points)im.v[Math.round(y)*80+Math.round(x)]=255
		edges.push(e)

		return id
	}
	const tip=node(33,8),root=node(33,20),end=node(33,30),cross=node(14,30),anchor=node(14,36)
	const a=node(30,36),b=node(36,36),hook=node(37,21),leaf=node(42,23)
	edge(tip,root,10)
	edge(root,end,10)
	const arm=edge(tip,node(36,6),11)
	const through=[edge(root,node(20,20),4),edge(node(35,20),node(54,20),4)]
	edge(cross,end,12)
	edge(cross,anchor,13)
	const lower=[edge(anchor,a,14),edge(b,node(56,36),14)]
	edge(hook,leaf,15)
	const mass=(id,x0,y0,vertices,pair)=>{
		const [x,y]=point(x0,y0)
		for(const i of vertices)nodes[i].masses.push(id)
		im.v[y*80+x]=255
		return {id,x,y,nodes:vertices,through:[pair],runs:[[y,x,x]]}
	}
	const masses=[mass(0,35,21,[root,hook],through),mass(1,33,33,[end,a,b],lower)]
	const trace=sampled({points:[point(33,20),point(42,23)]})
	for(const [u,v] of trace.points)im.v[Math.round(v)*80+Math.round(u)]=255
	const res={graph:{nodes,edges,masses},lines:[]}
	const stems=[[root,end,10],[root,tip,10],[cross,anchor,13],[cross,b,16]].map(([i,j,line],id)=>({
		id,staff:0,lineIds:[line],heads:[id<2?0:id],headPoint:nodes[i].pixels[0],freePoint:nodes[j].pixels[0],
		beams:id===0||id===3?[0]:[],beamCount:id===0||id===3?1:0,alternatives:[]
	}))
	stems[3].freePoint=point(57,30)
	const relations={frame:{d,n},staves:[{id:0,rows}],heads:[{id:0,x:masses[0].x,y:masses[0].y,staff:0,stems:[0,1]},
		{id:2,stems:[2]},{id:3,stems:[3]}],stems,symbols:[],beamGroups:[[0,3]],
		beams:[{id:0,stems:[0,3],lineIds:[]}],links:{headStem:[0,1].map(stemId=>({headId:0,stemId})),beamStem:[],accidentalHead:[]},
		signals:[{kind:'steag-ambiguu',heads:[0],stems:[1],items:[{kind:'trăsătură',id:0}]},
			{kind:'punte-deschisă',stems:[0,2,3],near:[1]}],unexplained:[{kind:'trăsătură',id:0,edges:[arm]}]}
	const input={res,relations},before=structuredClone(res)
	const proofs=candidates(input,im)
	assert.equal(proofs.length,1)
	const missing=structuredClone(input)
	missing.relations.stems[1].lineIds=[99]
	assert.deepEqual(candidates(missing,im),[])
	const conflict=structuredClone(input)
	conflict.relations.links.accidentalHead.push({headId:0})
	assert.deepEqual(candidates(conflict,im),[])
	apply(input,proofs[0])
	assert.deepEqual(relations.heads[0].stems,[0])
	assert.equal(relations.stems.length,3)
	assert.deepEqual(relations.beamGroups,[[2,0,3]])
	assert.deepEqual(candidates(input,im),[])
	const partial=require('./pen-axis-hook'),hooks=partial.candidates(input,im)
	assert.equal(hooks.length,1)
	const broken=structuredClone(im),[u,v]=point(42,23)
	broken.v[v*80+u]=0
	assert.deepEqual(partial.candidates(input,broken),[])
	partial.apply(input,hooks[0])
	assert.deepEqual(relations.stems[0].beams,[0,1,2])
	assert.deepEqual(partial.candidates(input,im),[])
	assert.deepEqual(res,before)
	cases++
}
console.log({cases})
