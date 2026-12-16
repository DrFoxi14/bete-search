'use strict'
const assert=require('node:assert/strict')
const {candidates,apply}=require('./pen-beam-interior')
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
	const rows=[16,28,40,52,64].map((y,i)=>{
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
	const left=node(16,28),joint=node(32,28),right=node(48,28),tip=node(32,52)
	const row=[edge(left,joint,1),edge(joint,right,1)]
	const beam=[edge(left,joint,10),edge(joint,right,10)]
	for(const [i,x] of [[beam[0],24],[beam[1],40]]){
		const e=edges[i]
		edges[i]=sampled({...e,points:[e.points[0],point(x,22),e.points.at(-1)]})
		for(const [u,v] of edges[i].points)im.v[Math.round(v)*80+Math.round(u)]=255
	}
	nodes[joint].through=[row,beam]
	edge(joint,tip,11)
	const fork=[edge(tip,node(26,56),12),edge(tip,node(40,48),12)]
	const [x,y]=point(40,25)
	const res={graph:{nodes,edges},lines:[]}
	const relations={frame:{d,n},staves:[{id:0,rows}],heads:[{id:0,x,y,staff:0,stems:[0],duration:2}],
		stems:[{id:0,staff:0,heads:[0],lineIds:[11],headPoint:point(32,28),freePoint:point(32,52),beams:[],beamCount:0},
			...[16,48].map((x,i)=>({id:i+1,staff:0,heads:[],lineIds:[],freePoint:point(x,28),beams:[0]}))],
		links:{headStem:[{headId:0,stemId:0}],beamStem:[],accidentalHead:[]},symbols:[],
		signals:[{kind:'steag-ambiguu',heads:[0],stems:[0],items:[{kind:'trăsătură',id:0}]}],
		unexplained:[{kind:'trăsătură',id:0,edges:fork}],beams:[{id:0,lineIds:[10],stems:[1,2]}],beamGroups:[[1,2]]}
	const input={res,relations},before=structuredClone(res)
	const proofs=candidates(input,im)
	assert.equal(proofs.length,1)
	const missing=structuredClone(input)
	missing.res.graph.nodes[joint].through=[row]
	assert.deepEqual(candidates(missing,im),[])
	const conflict=structuredClone(input)
	conflict.relations.links.accidentalHead.push({headId:0})
	assert.deepEqual(candidates(conflict,im),[])
	const broken=structuredClone(im),[u,v]=point(24,22)
	broken.v[v*80+u]=0
	assert.deepEqual(candidates(input,broken),[])
	apply(input,proofs[0])
	assert.deepEqual(relations.beamGroups,[[1,0,2]])
	assert.deepEqual(relations.beams[0].stems,[1,0,2])
	assert.deepEqual(relations.stems[0].headPoint,point(32,52))
	assert.equal(relations.heads[0].duration,null)
	assert.equal(relations.signals[0].prior.head.duration,2)
	assert.deepEqual(candidates(input,im),[])
	assert.deepEqual(res,before)
	cases++
}
console.log({cases})
