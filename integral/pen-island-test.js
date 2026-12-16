'use strict'
const assert=require('node:assert/strict')
const {resolve}=require('./score-system')
const {side}=require('./score-voices')
function fixture(n,optional){
	const ids=Array.from({length:n},(_,i)=>i)
	const heads=ids.map(id=>({id,x:id,y:0,staff:0,hollow:false,stems:[id]}))
	const stems=ids.map(id=>({id,staff:0,heads:[id],beams:[],beamCount:0}))
	return {res:{graph:{edges:[]}},relations:{heads,stems,staves:[],symbols:[],frame:{d:[1,0]},
		beams:[],signals:[],detachedRuns:[{stems:ids,optional}]}}
}
for(let n=2;n<=7;n++)for(const optional of [[],[0],[n-1],[0,n-1]]){
	const input=fixture(n,optional)
	if(n-optional.length<2){
		assert.throws(()=>resolve(input,true,true),/Invalid detached/)
		continue
	}
	const m=resolve(input,true,true),closed=resolve(input)
	delete input.relations.detachedRuns
	assert.deepEqual(closed,resolve(input))
	const result=side(m,0,input.relations.stems.map(t=>t.id)),seen=new Set()
	for(const opt of result.options){
		const events=opt.picks.map((k,i)=>m.vars[result.ids[i]].choices[k])
		const beam=events.pop(),members=[]
		for(const [i,t] of events.entries()){
			assert.equal(t.count,t.unlinked)
			assert.equal(t.count,Number(beam.acrossPaper.includes(i)))
			if(t.count){
				assert.equal(t.detachedRun,0)
				members.push(i)
			}
		}
		if(beam.take)assert(opt.voices.some(v=>members.every(i=>v.includes(i))))
		seen.add(members.join())
	}
	const expected=new Set([''])
	for(let mask=0;mask<2**n;mask++){
		const selected=Array.from({length:n},(_,i)=>i).filter(i=>mask&(1<<i))
		if(n-selected.length===optional.filter(i=>!selected.includes(i)).length)expected.add(selected.join())
	}
	assert.deepEqual(seen,expected)
}
const bad=fixture(3,[])
bad.relations.detachedRuns.push({stems:[0,1],optional:[]})
assert.throws(()=>resolve(bad,true,true),/Conflicting/)
console.log('Detached groups, optional ends, voice membership and closed inventory OK')
