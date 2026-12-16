'use strict'
const assert=require('node:assert/strict')
const {candidates,apply}=require('./pen-ledger-pivot')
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
	const root=node(32,26),tip=node(32,42),left=node(22,42),right=node(27,42)
	edge(root,tip,11)
	const near=[edge(left,node(18,42),12),edge(right,tip,12),edge(tip,node(42,42),12)]
	const far=[edge(node(18,48),node(22,48),13),edge(node(27,48),node(42,48),13)]
	const [x,y]=point(24,45)
	im.v[y*80+x]=255
	const res={graph:{nodes,edges,masses:[{id:0,x,y,through:[near.slice(0,2),far],runs:[[y,x,x]]}]},lines:[]}
	const strokes=[near,far].map((edges,id)=>({kind:'trăsătură',id,edges}))
	const items=strokes.map(({kind,id})=>({kind,id})).concat({kind:'masă',id:0})
	const relations={frame:{d,n},staves:[{id:0,rows},{id:1,rows:rows.map(q=>({...q,a:q.a+50}))}],
		heads:[{id:0,x:point(32,24)[0],y:point(32,24)[1],staff:0,stems:[0],duration:1}],
		stems:[{id:0,staff:0,heads:[0],lineIds:[11],headPoint:point(32,26),freePoint:point(32,42),beams:[],beamCount:0}],
		links:{headStem:[{headId:0,stemId:0}],beamStem:[],accidentalHead:[]},symbols:[],beams:[],
		signals:[{kind:'steag-ambiguu',heads:[0],stems:[0],items},{kind:'portativ-ambiguu',heads:[0],stems:[0],staves:[0,1]}],
		unexplained:strokes}
	const input={res,relations},before=structuredClone(res)
	const proofs=candidates(input,im)
	assert.equal(proofs.length,1)
	const missing=structuredClone(input)
	missing.res.graph.masses[0].through.pop()
	assert.deepEqual(candidates(missing,im),[])
	const conflict=structuredClone(input)
	conflict.relations.links.accidentalHead.push({headId:0})
	assert.deepEqual(candidates(conflict,im),[])
	const broken=structuredClone(im)
	broken.v[y*80+x]=0
	assert.deepEqual(candidates(input,broken),[])
	apply(input,proofs[0])
	assert.equal(relations.stems[0].staff,1)
	assert.equal(relations.heads[0].staff,1)
	assert.equal(relations.heads[0].duration,null)
	assert.equal(relations.signals[0].prior.head.staff,0)
	assert(strokes.every(t=>t.class==='linie-suplimentară'))
	assert.deepEqual(candidates(input,im),[])
	assert.deepEqual(res,before)
	cases++
}
console.log({cases})
