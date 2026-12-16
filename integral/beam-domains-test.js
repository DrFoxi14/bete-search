'use strict'
const assert=require('assert/strict')
const {solve}=require('./beam-domains')

const {check}=require('./beam-domains-oracle')
let seed=1111
function random(n){
	seed=(Math.imul(seed,1664525)+1013904223)>>>0
	return Math.floor(seed*n/4294967296)
}
for(let trial=0;trial<500;trial++){
	const n=2+random(5),m=1+random(8)
	const stems=Array.from({length:n},(_,id)=>({id,counts:[1+random(m)]}))
	const bars=Array.from({length:m},(_,id)=>{
		const owners=stems.filter(()=>random(2)).map(s=>s.id)
		return {id,stems:owners.length?owners:[random(n)]}
	})
	for(const s of stems){
		const k=bars.filter(b=>b.stems.includes(s.id)).length
		if(random(3))s.counts.push(k)
		if(random(2))s.counts.push(Math.max(0,k-1))
	}
	check(stems,bars)
	check(stems,bars,null,bars.filter(b=>(b.id+trial)%3===0).map(b=>b.id))
}
const dense=solve([0,1].map(id=>({id,counts:[35]})),Array.from({length:70},(_,id)=>({id,stems:[0,1]})))
assert.equal(dense.ways,'112186277816662845432')
assert.deepEqual(dense.solutions[0].required,[])
assert.equal(dense.solutions[0].possible.length,70)
assert.throws(()=>solve([{id:0,counts:[1]},{id:1,counts:[1]}],[{id:1,stems:[0,0]}]))
assert.throws(()=>solve([{id:0,counts:[1]},{id:1,counts:[1]}],[],[7]))
console.log('1000 exhaustive comparisons and 70-beam multiplicity OK')
