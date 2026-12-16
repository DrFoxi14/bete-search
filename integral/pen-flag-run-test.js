'use strict'
const assert=require('node:assert/strict')
const {resolve}=require('./score-system')
const {side}=require('./score-voices')
function fixture(size){
	const ids=Array.from({length:size},(_,i)=>i)
	const heads=ids.map(id=>({id,x:id,y:0,staff:0,hollow:false,stems:[id]}))
	const stems=ids.map(id=>({id,staff:0,heads:[id],beams:id?[]:[0],beamCount:0}))
	return {res:{graph:{edges:[]}},relations:{heads,stems,staves:[],symbols:[],frame:{d:[1,0]},
		beams:[{id:0,stems:[0]}],signals:[{kind:'steag-ambiguu',stems:[0],heads:[0],flags:1}],
		openFlagRuns:[{beam:0,anchor:0,stems:ids}]}}
}
for(let n=2;n<=7;n++){
	const input=fixture(n),m=resolve(input,true,true),closed=resolve(input)
	assert.deepEqual(closed.vars[0].choices.map(t=>t.take),[0,1])
	assert.deepEqual(closed.components.find(c=>c.ids.includes(0)).support[0],[0])
	const result=side(m,0,input.relations.stems.map(t=>t.id+1))
	const seen=new Set()
	for(const opt of result.options){
		const [beam,...events]=opt.picks.map((k,i)=>m.vars[result.ids[i]].choices[k])
		for(const [i,t] of events.entries()){
			assert.equal(t.count,beam.take)
			assert.equal(t.unlinked,i?beam.take:0)
			if(beam.take){
				assert.equal(t.flag,0)
				assert.equal(t.flagRun,0)
				assert.equal(opt.voices.length,1)
			}
		}
		seen.add(beam.take?'beam':events[0].flag?'flag':'unmarked')
	}
	assert.deepEqual(seen,new Set(['beam','flag','unmarked']))
}
const bad=fixture(3)
bad.relations.openFlagRuns[0].stems.push(2)
assert.throws(()=>resolve(bad,true,true),/Conflicting/)
console.log('Flag, joint beam and unmarked alternatives verified')
