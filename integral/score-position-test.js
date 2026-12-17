'use strict'
const assert=require('node:assert/strict')
const {review,domain,diatonic,intervals}=require('./score-position')
assert.equal(diatonic(28,0),'C4')
assert.equal(diatonic(30,6),'F3')
assert.equal(diatonic(38,6),'G4')
assert.equal(diatonic(0,1),'B-1')
assert.deepEqual(domain([{kind:'line',row:0}],false),[-1,0,1])
assert.deepEqual(domain([{kind:'space',row:0}],true),[0,1,2])
assert.deepEqual(intervals([1,2],[0,2]),[-1,0,1,2])
for(const d of [[1,0],[0,1],[-1,0],[0,-1]]){
	const n=[-d[1],d[0]],width=41
	const im={width,height:width,v:new Uint8Array(width*width)}
	const xy=([u,v])=>d.map((x,i)=>20+x*u+n[i]*v)
	const index=([x,y])=>x+y*width
	const origin=20*(n[0]+n[1])
	const lines=[],rows=[]
	for(let i=0;i<5;i++){
		const points=Array.from({length:31},(_,j)=>xy([j-15,(i-2)*8]))
		for(const p of points)im.v[index(p)]=1
		rows.push({a:origin+(i-2)*8,b:0,lineIds:[i]})
		lines.push({id:i,points})
	}
	const heads=[],masses=[]
	for(const [id,p] of [[0,[-9,4]],[1,[0,-4]],[2,[9,0]]]){
		const [x,y]=xy(p)
		heads.push({id,x,y,staff:0})
		const runs=[]
		for(let j=y-1;j<=y+1;j++){
			runs.push([j,x-1,x+1])
			for(let i=x-1;i<=x+1;i++)im.v[index([i,j])]=1
		}
		masses.push({id,x,y,runs,through:[],lobes:[{x,y}]})
	}
	const relations={heads,frame:{d,n},staves:[{id:0,rows}],symbols:[{id:0,kind:'cheie-do',staff:0}]}
	const input={relations,res:{lines,graph:{masses}}}
	const vars=heads.map(t=>({kind:'stem',heads:[t.id],lo:t.id,hi:t.id}))
	const run=()=>review(input,im,{vars},{sides:[{staff:0,bars:[0,1],events:[0,1,2]}]},{rowForks:{proposals:[]}})
	const result=run()
	assert.deepEqual(result.heads.map(t=>t.indices),[[5],[3],[3,4,5]])
	assert.deepEqual(result.steps.map(t=>t.deltas),[[2],[-2,-1,0]])
	assert.equal(result.anchors[0].choices.length,5)
	assert(result.conditional&&!result.reconstructed)
	im.v[index(xy([-9,4]))]=0
	assert.deepEqual(run().heads.map(t=>t.head),[1,2])
	masses.push({...masses[1]})
	assert.deepEqual(run().heads.map(t=>t.head),[2])
}
