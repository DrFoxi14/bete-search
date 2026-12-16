'use strict'
const assert=require('node:assert/strict')
const {resolve}=require('./score-system')
const {side}=require('./score-voices')
function fixture(n){
	const ids=Array.from({length:2+n},(_,i)=>i)
	const heads=ids.map(id=>({id,x:id,y:0,staff:0,hollow:false,stems:[id]}))
	const stems=ids.map(id=>({id,staff:0,heads:[id],beams:id<2?[0]:[],beamCount:id<2?1:0}))
	return {res:{graph:{edges:[]}},relations:{heads,stems,staves:[],symbols:[],signals:[],frame:{d:[1,0]},
		beams:[{id:0,stems:[0,1]}],openBeamContacts:[{beam:0,contacts:ids.slice(2).map(stem=>({stem}))}]}}
}
for(let n=1;n<=5;n++){
	const input=fixture(n)
	const m=resolve(input,true,true),beam=m.vars[0]
	const closed=resolve(input)
	delete input.relations.openBeamContacts
	assert.deepEqual(closed,resolve(input))
	const observed=new Set()
	for(const i of beam.retained){
		const b=beam.choices[i]
		assert(b.take)
		const mask=(b.acrossPaper||[]).reduce((s,k)=>s|(1<<(k-2)),0)
		observed.add(mask)
		for(const row of m.rows){
			const [event,carrier]=row.terms
			const expected=row.stem<2||Boolean(mask&(1<<(row.stem-2)))
			assert.equal(carrier.values[i],expected?-1n:0n)
			for(const j of m.vars[event.id].retained){
				const opt=m.vars[event.id].choices[j]
				assert.equal(event.values[j]+carrier.values[i]===0n,opt.count===Number(expected))
			}
		}
	}
	assert.equal(observed.size,2**n)
	if(n===1){
		const result=side(m,0,[1,2,3])
		assert(result.options.some(o=>o.voices.length===2&&o.voices.some(v=>v.length===1&&v[0]===3)))
		assert(result.options.every(o=>!beam.choices[o.picks[0]].acrossPaper||o.voices.length===1))
	}
}
const bad=fixture(1)
bad.relations.openBeamContacts[0].contacts.push({stem:2})
assert.throws(()=>resolve(bad,true,true),/Conflicting/)
console.log('Optional contacts, inactive branches, closed graph and independent voices OK')
