'use strict'
const assert=require('node:assert/strict')
const {candidates,apply}=require('./pen-mass-contour')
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
	const left=node(30,34),right=node(42,34)
	const axis=[edge(node(24,34),left,10),edge(left,right,10),edge(right,node(50,34),10)]
	const faces=[]
	for(const sign of [-1,1]){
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
	const ports=[node(35,28),node(37,28)]
	for(const i of ports)nodes[i].masses=[0]
	const runs=[35,36,37].map(i=>{const [x,y]=point(i,28);return [y,x,x]})
	const masses=[{id:0,nodes:ports,holes:0,runs}]
	const arc=edges[3],mid=arc.points.findIndex(([x,y])=>x===runs[1][1]&&y===runs[1][0])
	if(reverse)ports.reverse()
	edges.push({...arc,id:5,a:ports[1],points:arc.points.slice(mid+1)})
	arc.b=ports[0]
	arc.points=arc.points.slice(0,mid)
	faces[0].boundary.edges.push(5)
	faces[0].boundary.masses=[0]
	faces[1].boundary.masses=[]
	const res={graph:{nodes,edges,faces,masses},lines:[]}
	const relations={frame:{d,n},staves:[{id:0,rows:rows.map((q,i)=>({...q,a:q.a+22,lineIds:i===2?[10]:q.lineIds}))}],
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
	assert.deepEqual(relations.heads[0].staves,[0])
	assert.equal(relations.heads[0].staff,0)
	assert.equal(relations.heads[0].duration,null)
	assert.deepEqual(relations.heads[0].stems,[])
	assert.equal(relations.unexplained[0].class,undefined)
	assert.deepEqual(candidates(input,im),[])
	assert.deepEqual(res,before)
	cases++
}
console.log({cases})
