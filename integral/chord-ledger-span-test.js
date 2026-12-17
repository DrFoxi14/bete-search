'use strict'
const assert=require('node:assert/strict')
const {review,project}=require('./chord-ledger-span')
for(const d of [[1,0],[0,1],[-1,0],[0,-1]])for(const parity of [1,-1]){
	const n=[-d[1]*parity,d[0]*parity],width=41
	const pt=(u,v)=>d.map((x,i)=>20+x*u+n[i]*v)
	const xy=(u,v)=>({x:pt(u,v)[0],y:pt(u,v)[1]})
	const im={width,height:width,v:new Uint8Array(width*width)}
	const index=([x,y])=>x+y*width
	const origin=20*(n[0]+n[1]),rows=[0,3,6,9,12].map(v=>({a:origin+v,b:0,lineIds:[]}))
	const nodes=[-8,-2,2,8].map((u,id)=>({id,kind:Math.abs(u)===8?'end':'attach',
		pixels:[pt(u,-4)],masses:Math.abs(u)===8?[]:[0],...xy(u,-4)}))
	const edges=[[0,1],[2,3]].map(([a,b],id)=>({id,a,b,lineIds:[1],
		points:Array.from({length:7},(_,i)=>pt((id?2:-8)+i,-4))}))
	for(let i=-8;i<=8;i++)im.v[index(pt(i,-4))]=1
	const runs=[-1,0,1].map(i=>{const [x,y]=pt(i,-4);return [y,x,x]})
	const graph={nodes,edges,masses:[{runs,id:0}]}
	const heads=[{id:0,staff:0,stems:[0],...xy(0,-4)},{id:1,staff:0,stems:[0],...xy(1,-8)}]
	const unexplained=edges.map(e=>({id:e.id,edges:[e.id],lineIds:[1],class:'linie-suplimentară',ledgerHeads:[0]}))
	const r={stems:[{id:0,heads:[0,1],lineIds:[2]}],staves:[{id:0,rows}],frame:{d,n},heads,unexplained}
	const input={relations:r,res:{graph}},run=()=>review(input,im)
	const q=run()
	assert.equal(q.claims.length,1)
	const next=project(input,q,im)
	assert(next.relations.unexplained.every(t=>t.ledgerHeads.includes(1)))
	assert.throws(()=>project(next,q,im),/Stale/)
	assert.deepEqual(unexplained[0].ledgerHeads,[0])
	Object.assign(heads[1],xy(10,-8))
	assert.deepEqual(run().claims,[])
	Object.assign(heads[1],xy(1,1))
	assert.deepEqual(run().claims,[])
	Object.assign(heads[1],xy(1,-8))
	im.v[index(pt(5,-4))]=0
	assert.deepEqual(run().claims,[])
	im.v[index(pt(5,-4))]=1
	heads[1].stems=[]
	assert.deepEqual(run().claims,[])
}
