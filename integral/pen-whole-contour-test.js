'use strict'
const assert=require('node:assert/strict')
const {candidates,apply}=require('./pen-whole-contour')
const {sampled}=require('./anchor-cycle')
let cases=0
for(const split of [false,true])for(const reverse of [false,true])for(const lean of [-1,0,1])for(let turn=0;turn<4;turn++){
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
	const left=node(30,34),right=node(42,34)
	const axis=[edge(node(24,34),left,10),edge(left,right,10),edge(right,node(50,34),10)]
	const faces=[]
	for(const sign of split?[-1,1]:[-1]){
		const path=[]
		for(let i=0;i<=6;i++)path.push(point(30,34+i*sign))
		for(let i=31;i<42;i++)path.push(point(i,34+6*sign))
		for(let i=6;i>=0;i--)path.push(point(42,34+i*sign))
		if(reverse)path.reverse()
		const id=edges.length
		edges.push({id,lineIds:[11+id],points:path,a:reverse?right:left,b:reverse?left:right})
		for(const [x,y] of path)im.v[y*80+x]=255
		const runs=[]
		for(let i=31;i<42;i++)for(let j=1;j<6;j++){
			const [x,y]=point(i,34+j*sign)
			runs.push([y,x,x])
		}
		faces.push({id:faces.length,boundary:{edges:[axis[1],id]},runs})
	}
	const res={graph:{nodes,edges,faces},lines:[]}
	const relations={frame:{d,n},staves:[{id:0,rows},{id:1,rows:rows.map(q=>({...q,a:q.a+44}))}],
		heads:[],stems:[],beams:[],barlines:[],symbols:[],signals:[],unexplained:[{id:0,kind:'trăsătură',edges:axis}]}
	const input={res,relations},before=structuredClone(res)
	const proofs=candidates(input,im)
	assert.equal(proofs.length,1)
	const broken=structuredClone(im),[u,v]=point(36,28)
	broken.v[v*80+u]=0
	assert.deepEqual(candidates(input,broken),[])
	const filled=structuredClone(im)
	for(const [y,x] of faces[0].runs)filled.v[y*80+x]=255
	assert.deepEqual(candidates(input,filled),[])
	const separate=structuredClone(input)
	separate.res.graph.edges[axis[2]].lineIds=[99]
	assert.deepEqual(candidates(separate,im),[])
	apply(input,proofs[0])
	assert.deepEqual(relations.heads[0].staves,[0,1])
	assert.equal(relations.heads[0].staff,null)
	assert.equal(relations.heads[0].duration,null)
	assert.deepEqual(relations.heads[0].stems,[])
	assert.equal(relations.unexplained[0].class,'linie-suplimentară')
	assert.deepEqual(candidates(input,im),[])
	assert.deepEqual(res,before)
	const row=require('./pen-row-contour')
	const staffInput={res:structuredClone(before),relations:{...relations,heads:[],signals:[],unexplained:[],
		staves:[{id:0,rows:rows.map((q,i)=>({...q,a:q.a+22,lineIds:i===2?[10]:q.lineIds}))}]}}
	const graph=staffInput.res.graph
	if(!split){
		graph.edges[axis[1]].lineIds=[99]
		graph.edges[3].lineIds=[99]
		for(const i of [left,right])graph.nodes[i].through=[[axis[1],3]]
	}else graph.nodes[2].masses=[1]
	const witness=row.candidates(staffInput,im)
	assert.equal(witness.length,1)
	assert.deepEqual(row.candidates(staffInput,broken),[])
	assert.deepEqual(row.candidates(staffInput,filled),[])
	const unrelated=structuredClone(staffInput)
	unrelated.res.graph.edges[axis[2]].lineIds=[98]
	assert.deepEqual(row.candidates(unrelated,im),[])
	row.apply(staffInput,witness[0])
	assert.equal(staffInput.relations.heads[0].staff,0)
	assert.equal(staffInput.relations.heads[0].duration,null)
	assert.deepEqual(row.candidates(staffInput,im),[])
	cases++
}
console.log({cases})
