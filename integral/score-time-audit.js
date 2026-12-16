'use strict'
const fs=require('node:fs')
const assert=require('node:assert/strict')
const {pages}=require('../data/muscima-pp/splits.json').waves.v1
const {dir}=require('./score-source')
const {clock}=require('./score-time')
// Exhaustive comparison without the solver's boundary cache. Each local
// option includes one representative partition, not all voice orderings.
let vectors=0,tuples=0n,conflicts=0
function check(v,ids,links,solutions){
	let found=0
	const indices=ids.flatMap(i=>v.systems[i].sides)
	function verify(intervals){
		if(found&&!solutions)return
		if(!clock(links,intervals))return
		if(intervals.length<ids.length){
			const s=v.systems[ids[intervals.length]]
			for(const ticks of new Set(s.common.map(t=>t.ticks)))verify([...intervals,{bars:s.bars,ticks}])
			return
		}
		const times=intervals.flatMap((t,j)=>v.systems[ids[j]].sides.map(()=>t.ticks))
		const sets=indices.map(()=>new Set())
		// After fixing the clock, sides with disjoint incidence closures
		// combine freely. Enumerate each connected product independently.
		const pending=new Set(indices.keys())
		let count=1n
		for(const start of pending){
			const group=new Set([start])
			for(const j of group){
				pending.delete(j)
				const ids=v.sides[indices[j]].ids
				for(const k of pending)if(v.sides[indices[k]].ids.some(i=>ids.includes(i)))group.add(k)
			}
			const order=[...group]
			let ways=0n
			function visit(used,path){
				if(ways&&!solutions)return
				if(path.length===order.length){
					ways++
					path.forEach((i,j)=>sets[order[j]].add(i))
					return
				}
				const k=order[path.length],s=v.sides[indices[k]]
				for(const [i,t] of s.options.entries()){
					if(t.ticks!==times[k]||s.ids.some((id,j)=>used.has(id)&&used.get(id)!==t.picks[j]))continue
					visit(new Map([...used,...s.ids.map((id,j)=>[id,t.picks[j]])]),[...path,i])
				}
			}
			visit(new Map(),[])
			if(!ways)return
			count*=ways
		}
		found++
		if(!solutions)return
		const match=solutions.filter(u=>intervals.every((t,i)=>u.intervals[i].ticks===t.ticks))
		assert.equal(match.length,1)
		assert.equal(String(count),match[0].optionTuples)
		assert.deepEqual(match[0].intervals.flatMap(t=>t.support),sets.map(s=>[...s].sort((a,b)=>a-b)))
		tuples+=count
		vectors++
	}
	verify([])
	if(solutions)assert.equal(found,solutions.length)
	return found
}
assert.equal(pages.length,15)
for(const page of pages){
	const v=JSON.parse(fs.readFileSync(dir+page+'.voices.json'))
	for(const c of v.timeline.chains){
		if(c.solutions.length){
			check(v,c.ids,c.links,c.solutions)
			continue
		}
		assert(c.conflict.every(i=>c.ids.includes(i)))
		conflicts++
		assert.equal(check(v,c.conflict,c.links),0)
		for(const id of c.conflict)assert(check(v,c.conflict.filter(t=>t!==id),c.links)>0)
	}
}
console.log({vectors,tuples:String(tuples),conflicts})
