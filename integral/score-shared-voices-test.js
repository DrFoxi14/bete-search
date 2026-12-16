'use strict'
const assert=require('node:assert/strict')
const {solve}=require('./score-shared-voices')
let cases=0
for(const n of [2,3,4]){
	const group={beams:[10,20],pairs:Array.from({length:n},(_,i)=>({head:i,stems:[2*i,2*i+1]}))}
	const vars=group.beams.map(ref=>({kind:'beam',ref,choices:[{take:1}],retained:[0]}))
	const rows=[]
	for(const ref of group.pairs.flatMap(t=>t.stems)){
		const id=vars.length
		vars.push({kind:'stem',ref,choices:['1','2'].map(ticks=>({ticks,count:1})),retained:[0,1]})
		rows.push({kind:'incidence',terms:[{id,values:['1','1']},{id:ref%2,values:['-1']}],target:'0'})
	}
	const model={unit:'4',vars,rows}
	const result=solve(model,group)
	const expected=[]
	for(let bits=0;bits<2**(2*n);bits++){
		let left=0,right=0,ok=true
		const picks=[0,0]
		for(let j=0;j<n;j++){
			if(left!==right)ok=false
			const a=(bits>>(2*j))&1,b=(bits>>(2*j+1))&1
			left+=a+1
			right+=b+1
			picks.push(a,b)
		}
		if(ok)expected.push(picks.join())
		cases++
	}
	assert.deepEqual(result.solutions.map(t=>t.picks.join()).sort(),expected.sort())
	vars[2].retained=[0]
	vars[3].retained=[1]
	assert.deepEqual(solve(model,group).solutions,[])
	assert.throws(()=>solve({...model,rows:rows.slice(1)},group),/closure/)
}
console.log({sharedVoiceAssignments:cases})
