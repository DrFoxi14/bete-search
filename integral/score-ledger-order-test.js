'use strict'
const assert=require('node:assert/strict')
const {review,project}=require('./score-ledger-order')
let cases=0
for(const d of [[1,0],[0,1],[-1,0],[0,-1]])for(const side of [-1,1])for(const lean of [-1,0,1]){
	const n=[-d[1],d[0]],frame={d,n}
	const xy=(u,v)=>d.map((x,i)=>32+x*(u+lean*v)+n[i]*v*side)
	const point=(u,v)=>{const [x,y]=xy(u,v);return {x,y}}
	const im={width:64,height:64,v:new Uint8Array(4096)}
	const mark=([x,y])=>{im.v[y*64+x]=1}
	const rows=[-8,-6,-4,-2,0].map(v=>({a:32*(n[0]+n[1])+side*v,b:0})).sort((a,b)=>a.a-b.a)
	const staves=[{id:0,rows,U0:-64,U1:64}]
	const nodes=[],edges=[],masses=[]
	const unexplained=[5,9].map((v,id)=>{
		const points=[-2,-1,0,1,2].map(u=>xy(u,v))
		points.forEach(mark)
		const a=nodes.length
		nodes.push({pixels:[points[0]]},{pixels:[points.at(-1)]})
		edges.push({id,a,b:a+1,points})
		return {id,kind:'trăsătură',class:'linie-suplimentară',ledgerHeads:[id],edges:[id],touches:{stems:[0]}}
	})
	const heads=[2,12].map((v,id)=>({id,...point(0,v),staff:0,stems:[0],pos:side*(id?4:2.5)}))
	const stem={id:0,heads:[0,1],staff:0,headPoint:xy(0,-2)}
	const r={frame,staves,stems:[stem],heads,unexplained,signals:[]}
	const input={res:{graph:{nodes,edges,masses}},relations:r}
	const prior={ledgerPorts:{claims:[]},ledgerChain:{claims:[]}}
	const read=()=>review(input,im,prior)
	const view=()=>project(input,read()).relations.unexplained[0]
	assert.deepEqual(view().ledgerHeads,[1])
	assert.deepEqual(unexplained[0].ledgerHeads,[0])
	heads[1].pos=null
	assert.deepEqual(view().ledgerHeads,[])
	assert.equal(view().ledgerAlternatives[0].head,1)
	heads[0].pos=side*3
	assert.equal(read().claims.length,0)
	heads[0].pos=side*2
	unexplained.pop()
	assert.equal(read().claims.length,0)
	prior.ledgerChain.claims.push({stem:0,side,evidence:[0],lines:[]})
	assert.equal(read().claims[0].reason,'shaft-overlap')
	assert.deepEqual(view().ledgerHeads,[])
	prior.ledgerChain.claims.pop()
	heads.pop()
	stem.heads.pop()
	const items=[-1,3].map((v,id)=>{
		const [x,y]=xy(5,v)
		mark([x,y])
		masses.push({id,x,y,nodes:[],runs:[[y,x,x]]})
		return {kind:'masă',id}
	})
	r.signals.push({kind:'punct-ambiguu',heads:[0],items})
	assert.equal(read().claims[0].reason,'divided-dots')
	assert.deepEqual(view().ledgerHeads,[])
	items.pop()
	assert.equal(read().claims.length,0)
	cases++
}
console.log({cases})
