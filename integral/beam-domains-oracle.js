'use strict'
const assert=require('assert/strict')
const {solve}=require('./beam-domains')

// Independent exhaustive oracle for small systems.
function check(stems,bars,observed,required=[]){
	const result=solve(stems,bars,required),expected=new Map()
	if(observed){
		assert.deepEqual(observed.solutions,result.solutions)
		assert.equal(observed.ways,result.ways)
	}
	assert(bars.length<31,'bit mask overflow in exhaustive test')
	assert.deepEqual(result,solve([...stems].reverse(),[...bars].reverse().map(b=>({...b,stems:[...b.stems].reverse()})),[...required].reverse()))
	for(let mask=0;mask<2**bars.length;mask++){
		const chosen=bars.filter((_,k)=>mask&(1<<k))
		if(required.some(i=>!chosen.some(b=>b.id===i)))continue
		const counts=stems.map(s=>chosen.filter(b=>b.stems.includes(s.id)).length)
		if(stems.some((s,i)=>!s.counts.includes(counts[i])))continue
		const seen=new Set([stems[0].id])
		for(const i of seen)for(const b of chosen)if(b.stems.includes(i))for(const j of b.stems)seen.add(j)
		if(seen.size!==stems.length)continue
		const key=counts.join()
		if(!expected.has(key))expected.set(key,[])
		expected.get(key).push(chosen.map(t=>t.id))
	}
	assert.equal(result.solutions.length,expected.size)
	for(const q of result.solutions){
		const choices=expected.get(q.counts.join())
		assert.equal(q.ways,String(choices.length))
		assert.deepEqual(q.required,bars.filter(b=>choices.every(c=>c.includes(b.id))).map(b=>b.id))
		assert.deepEqual(q.possible,bars.filter(b=>choices.some(c=>c.includes(b.id))).map(b=>b.id))
	}
	for(const [i,t] of result.events.entries()){
		const counts=[...new Set([...expected.keys()].map(k=>Number(k.split(',')[i])))].sort((a,b)=>a-b)
		assert.deepEqual(t.counts,counts)
		assert.equal(t.baseQuarter,counts.length===1?'1/'+2**counts[0]:null)
		assert.equal(t.duration,null)
	}
}
module.exports={check}
