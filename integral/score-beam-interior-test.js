'use strict'
const assert=require('node:assert/strict')
const {paths,eligible,branch}=require('./score-beam-interior')
for(const d of [[1,0],[0,1],[-1,0],[0,-1]]){
	const p=i=>d.map(t=>4+t*i)
	const nodes=[0,3].map((k,id)=>({id,x:p(k)[0],y:p(k)[1],pixels:[p(k)]}))
	const edges=[{id:0,a:0,b:1,lineIds:[5],points:[p(0),p(3)]}]
	const im={width:9,height:9,v:new Uint8Array(81)}
	const index=([x,y])=>x+y*im.width
	for(let k=0;k<=3;k++)im.v[index(p(k))]=1
	const stem={id:1,staff:0,freePoint:p(0),heads:[3],beams:[],beamCount:0}
	const peer={id:2,staff:0,freePoint:p(3),heads:[4],beams:[6]}
	const beam={id:6,lineIds:[5],stems:[2],x1:p(-1)[0],y1:p(-1)[1],x2:p(3)[0],y2:p(3)[1]}
	const r={frame:{d},staves:[{rows:[]}],stems:[stem,peer],beams:[beam],signals:[],
		heads:[{id:3,stems:[1],staff:0}],links:{beamStem:[{beamId:6,stemId:2}],headStem:[{headId:3,stemId:1}]}}
	const input={relations:r,res:{graph:{nodes,edges}}}
	const [q]=paths(input,im)
	assert(q.interior&&eligible(r,q))
	assert.deepEqual(q.shared,[])
	const next=branch(input,q).relations
	assert.deepEqual(next.beams[0].stems,[2,1])
	assert.equal(next.beams[0].optionalRung,1)
	assert.deepEqual(beam.stems,[2])
	assert.deepEqual(stem.beams,[])
	r.staves[0].rows.push({lineIds:[5]})
	assert.deepEqual(paths(input,im)[0].shared,[0])
	assert(!eligible({...r,openFlagRuns:[{beam:6,stems:[2,1]}]},q))
	assert(!eligible({...r,heads:[{id:3,stems:[1,2],staff:0}]},q))
	beam.x1=4
	beam.y1=4
	assert(!eligible(r,paths(input,im)[0]))
	peer.staff=1
	assert.deepEqual(paths(input,im),[])
	peer.staff=0
	im.v[index(p(1))]=0
	assert.deepEqual(paths(input,im),[])
}
