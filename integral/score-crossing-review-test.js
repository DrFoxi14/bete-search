'use strict'
const assert=require('node:assert/strict')
const {crossingReview}=require('./score-crossing-review')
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
	edge(node(24,34),left,4)
	const base=edge(left,right,4)
	edge(right,node(54,34),4)
	const shaft=edge(right,node(42,46),10)
	const rays=[edge(right,node(49,30),12),edge(right,node(50,27),12)]
	const path=[]
	for(let i=0;i<=6;i++)path.push(point(30,34-i))
	for(let i=31;i<42;i++)path.push(point(i,28))
	for(let i=6;i>=0;i--)path.push(point(42,34-i))
	if(reverse)path.reverse()
	const id=edges.length
	edges.push({id,lineIds:[11],points:path,a:reverse?right:left,b:reverse?left:right})
	for(const [x,y] of path)im.v[y*80+x]=255
	for(const n of nodes)n.degree=edges.filter(e=>e.a===n.id||e.b===n.id).length
	const runs=[]
	for(let i=31;i<42;i++)for(let j=29;j<34;j++){
		const [x,y]=point(i,j)
		runs.push([y,x,x])
	}
	const faces=[{id:0,boundary:{edges:[base,id]},runs}]
	const res={graph:{nodes,edges,faces},lines:[]}
	const [x,y]=point(36,31)
	const h={id:1,x,y,staff:0,stems:[],alternatives:[{fill:'gol',faces:[0]}]}
	const r={frame:{d,n},staves:[{id:0,rows:rows.map(q=>({...q,a:q.a+14}))}],
		heads:[h,{id:2,staff:0,stems:[5]}],stems:[{id:5,staff:0,heads:[2]}],
		unexplained:rays.map(i=>({id:i,edges:[i],kind:'trăsătură'})),
		signals:[{kind:'tijă-prin-joncțiuni',stems:[5],proof:{shaft:[shaft],internal:[1],terminal:2,vertices:[right]}}]}
	const input={res,relations:r},before=structuredClone(input)
	const m={unit:'4',vars:[{kind:'stem',ref:5,heads:[2],retained:[0,1],choices:[{d:0,ticks:'8'},{d:1,ticks:'12'}]}]}
	const run=()=>crossingReview(input,im,m)
	const result=run()
	assert.deepEqual(input,before)
	assert.equal(result.reconstructed,false)
	assert.equal(result.branches.length,1)
	assert.deepEqual(result.branches[0].alternatives.map(q=>[q.loop.ticks,q.terminal.ticks]),[['16','8'],['24','8'],['16','12'],['24','12']])
	m.vars[0].retained=[0]
	assert.equal(run().branches[0].alternatives.length,2)
	r.unexplained[0].class='claimed'
	assert.deepEqual(run().branches,[])
	delete r.unexplained[0].class
	r.signals[0].proof.vertices=[]
	assert.deepEqual(run().branches,[])
	cases++
}
console.log({cases})
