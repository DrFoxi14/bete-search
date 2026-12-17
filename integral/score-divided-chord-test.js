'use strict'
const assert=require('node:assert/strict')
const {review,project}=require('./score-divided-chord')
let cases=0
for(const d of [[1,0],[0,1],[-1,0],[0,-1]])for(const side of [-1,1])for(const lean of [-1,0,1]){
	const n=[-d[1],d[0]],frame={d,n}
	const xy=(u,v)=>d.map((x,i)=>32+x*(u+lean*Math.floor(v/4))+n[i]*v*side)
	const point=(u,v)=>{const [x,y]=xy(u,v);return {x,y}}
	const im={width:64,height:64,v:new Uint8Array(4096)}
	const mark=([x,y])=>{im.v[y*64+x]=1}
	const rows=[-32,-24,-16,-8,0].map(v=>({a:32*(n[0]+n[1])+side*v,b:0,lineIds:[v]})).sort((a,b)=>a.a-b.a)
	const nodes=[],edges=[],faces=[],masses=[]
	for(const v of [0,8]){
		const points=Array.from({length:15},(_,i)=>xy(i-7,v))
		points.forEach(mark)
		const a=nodes.length,id=edges.length
		nodes.push({pixels:[points[0]]},{pixels:[points.at(-1)]})
		edges.push({id,a,b:a+1,lineIds:[v],points})
		for(const sign of [-1,1]){
			const runs=[]
			for(let j=1;j<=3;j++)for(let u=-4;u<=4;u++){
				const [x,y]=xy(u,v+j*sign)
				runs.push([y,x,x])
			}
			const paper=new Set(runs.map(([y,x])=>x+64*y))
			for(const k of paper)for(const l of [k-1,k+1,k-64,k+64])if(!paper.has(l))im.v[l]=1
			faces.push({id:faces.length,runs,boundary:{masses:[0],edges:[id]}})
		}
	}
	const h={...point(0,4),id:0,staff:0,stems:[0]}
	nodes.push({...point(5,-3),id:nodes.length})
	masses.push({...point(0,4),id:0,nodes:[nodes.length-1]})
	const items=[-2,6].map(v=>{
		const id=masses.length,[x,y]=xy(14,v)
		mark([x,y])
		masses.push({id,x,y,nodes:[],runs:[[y,x,x]]})
		return {id,kind:'masă'}
	})
	const r={frame,heads:[h],staves:[{id:0,rows}],stems:[{id:0,staff:0,heads:[0],headPoint:xy(5,-3)}],
		links:{headStem:[{headId:0,stemId:0}]},signals:[{kind:'punct-ambiguu',heads:[0],items}],
		unexplained:[{id:1,kind:'trăsătură',class:'linie-suplimentară',ledgerHeads:[0],edges:[1]}]}
	const input={res:{graph:{nodes,edges,faces,masses}},relations:r}
	const previous={ledgerOrder:{claims:[{id:1,inner:0,reason:'divided-dots'}]}}
	const m={unit:4,vars:[{kind:'stem',ref:0,heads:[0],retained:[0,1],choices:[0,1].map(d=>({d,hollow:true,ticks:String(8+d*4)}))}]}
	const read=()=>review(input,im,previous,m)
	const q=read()
	assert.equal(q.claims.length,1)
	assert.deepEqual(q.claims[0].readings.map(t=>t.ticks),['8','12'])
	const base=structuredClone(input)
	base.relations.unexplained[0].ledgerHeads=[]
	const view=project(base,q).relations
	assert.deepEqual(view.stems[0].heads,[0,1])
	assert.deepEqual(view.signals[0].dotOwners,[{mass:1,head:0},{mass:2,head:1}])
	assert(view.heads.every(t=>t.duration===null))
	assert.throws(()=>project(input,q),/Stale/)
	m.vars[0].retained=[0]
	assert.equal(read().claims[0].readings.length,1)
	items.reverse()
	assert.deepEqual(read().claims[0].parts.map(t=>t.dot),[1,2])
	faces[0].boundary.edges=[]
	assert.equal(read().claims.length,0)
	cases++
}
console.log({cases})
