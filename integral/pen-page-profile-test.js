'use strict'
const assert=require('node:assert/strict')
const {draw,extract}=require('./pen-scenes')
const {review}=require('./pen-meter-review')
const {resolve}=require('./score-system')
const {feedback}=require('./score-feedback')
const model={unit:'1',vars:[0,1,2].map(()=>({choices:[{ticks:'1'}],retained:[0]})),independent:[0,1,2].map(i=>({ids:[i],rows:[]}))}
const meter=[4,4],events=[0,1,2]
assert.equal(feedback(model,events,{meter}).requests[0].delta,'1')
model.vars[2].choices.push({ticks:'2'})
model.vars[2].retained.push(1)
assert.equal(feedback(model,events,{meter}).matches.length,1)
assert.deepEqual(feedback(model,events,{meter}).requests,[])
assert.throws(()=>feedback(model,events,{}))
let cases=0
for(const kind of ['three','four'])for(const turn of [0,1,2,3]){
	const scene=draw(kind,{turn}),d=extract(scene),r=d.relations
	assert.equal(r.heads.length,kind==='three'?3:4)
	// Remove only the first-pass attribution. The original bitmap and graph
	// are unchanged. The control image really has no fourth symbol.
	let hidden
	if(kind==='four'){
		hidden=r.heads.pop()
		const shaft=hidden.stems[0]
		r.stems=r.stems.filter(s=>s.id!==shaft)
		r.links.headStem=r.links.headStem.filter(t=>t.stemId!==shaft)
	}
	const im={width:scene.size,height:scene.size,v:scene.v}
	const m=resolve(d,true,true)
	const args={meter,staff:r.staves[0].id,lo:-scene.size*2,hi:scene.size*2}
	const result=review(d,im,m,args)
	assert.equal(result.requests.length,1)
	assert.equal(result.requests[0].delta,result.unit)
	assert.equal(result.proposals.length,hidden?1:0)
	if(hidden){
		const p=result.proposals[0],mass=d.res.graph.masses[p.mass]
		assert.deepEqual([mass.x,mass.y],[hidden.x,hidden.y])
		assert.equal(p.duration,null)
		assert.deepEqual(review(d,im,m,{...args,meter:[3,4]}).proposals,[])
	}
	assert.equal(result.duration,null)
	cases++
}
console.log({cases})
const peerModel={unit:'1',vars:[
	{choices:[{ticks:'1'}],retained:[0]},
	{choices:[{ticks:'3',reading:'note'},{ticks:'3',reading:'rest'}],retained:[0,1]}],
	independent:[{ids:[0],rows:[]},{ids:[1],rows:[]}]}
const request=feedback(peerModel,[0],{peer:[1],required:{id:1,reading:'rest'}})
assert.deepEqual(request.requests[0].reference,[[1,1]])
assert.equal(request.requests[0].delta,'2')
assert.throws(()=>feedback(peerModel,[0,0],{meter}))
assert.throws(()=>feedback(peerModel,[0],{peer:[0]}))
