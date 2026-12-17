'use strict'
const assert=require('node:assert/strict')
const {review,project}=require('./score-boundary-beam')
const {resolve}=require('./score-system')
for(const d of [[1,0],[0,1],[-1,0],[0,-1]])for(const reverse of [false,true]){
	const heads=[0,1,2,3].map(id=>({id,staff:0,x:id*id,y:2-id,stems:[id],hollow:false}))
	const stems=heads.map(({id})=>({id,staff:0,heads:[id],beams:id===2?[5,6]:id===3?[6]:[5],beamCount:1,
		alternatives:id===2?[{beamCount:2}]:[]}))
	const beams=[{id:5,stems:[0,1,2],lineIds:[8,9]},{id:6,stems:[2,3],lineIds:[11]}]
	if(reverse)stems.reverse()
	const links={beamStem:beams.flatMap(b=>b.stems.map(stemId=>({stemId,beamId:b.id})))}
	const staffSignals=[{kind:'limită-candidată',hypothesis:true,barline:4,competingBeams:[5]}]
	const barlines=[{id:4,hypothesis:true,staves:[0],lineIds:[8],proof:{line:8,claims:[5]}}]
	const input={res:{graph:{edges:[]}},relations:{heads,stems,beams,links,barlines,staffSignals,symbols:[],signals:[],staves:[{id:0}],frame:{d}}}
	const original=JSON.stringify(input)
	const trial=review(input)
	assert.equal(trial.claims.length,1)
	const m=resolve(project(input,trial),true,true)
	assert.equal(JSON.stringify(input),original)
	assert.equal(m.reconstructed,false)
	const c=m.independent.find(t=>t.ids.some(i=>m.vars[i].kind==='beam'&&m.vars[i].ref===5))
	const readings=new Set()
	for(const w of c.witnesses){
		const values={}
		c.ids.forEach((id,k)=>{
			const v=m.vars[id],q=v.choices[w[k]]
			values[v.kind+v.ref]=q.take??q.count
		})
		assert.equal(values.beam6,1)
		assert.equal(values.stem0,values.beam5)
		assert.equal(values.stem1,values.beam5)
		assert.equal(values.stem2,values.beam5+1)
		readings.add(values.beam5)
	}
	assert.deepEqual(readings,new Set([0,1]))
	for(const change of [r=>r.links.beamStem.shift(),r=>r.stems.find(s=>s.id===0).beams=[],r=>r.staffSignals.pop(),
		r=>r.barlines[0].proof.claims=[],r=>r.beams[0].lineIds=[9],r=>r.barlines[0].lineIds=[7]]){
		const copy=structuredClone(input)
		change(copy.relations)
		assert.equal(review(copy).claims.length,0)
	}
}
