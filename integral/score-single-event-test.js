'use strict'
const assert=require('node:assert/strict')
const {supportedChoices}=require('./score-single-event')
const choices=Array.from({length:16},(_,i)=>[null,0,1,2].filter((_,j)=>i&(1<<j)))
let count=0
for(const a of choices)for(const b of choices)for(const c of choices){
	const rows=[a,b,c],ok=rows.map(()=>new Set())
	for(const x of a)for(const y of b)for(const z of c){
		const tuple=[x,y,z],heads=tuple.filter(t=>t!==null)
		if(heads.length!==new Set(heads).size)continue
		tuple.forEach((v,i)=>ok[i].add(v))
	}
	assert.deepEqual(supportedChoices(rows),rows.map((row,i)=>row.filter(t=>ok[i].has(t))))
	count++
}
console.log({count})
