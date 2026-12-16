'use strict'
const assert=require('assert/strict')
const {solve}=require('./augmentation')
const event=(stem,b)=>({stem,heads:[stem],beams:Array(b).fill(0)})
const dot=(i,dots)=>({kind:'punct-ambiguu',heads:[i],stems:[i],dots,items:[{kind:'masă',id:i}]})
const g={issues:[],events:[event(1,1),event(2,1)]}
const a=dot(1,1),b=dot(2,1)
assert.deepEqual(solve(g,[a,b]).totals,['1/1','5/4','3/2'])
assert(solve(g,[a,b],'5/4').events.every(e=>e.options.length===2))
assert(solve(g,[a,b],'6/4').events.every(e=>e.options[0].dots===1))
assert.equal(solve(g,[a,b],'1/3').reason,'incompatible-span')
assert.equal(solve(g,[a,{...b,items:a.items}]).reason,'reused-ink')
assert.equal(solve(g,[a,a]).reason,'dot-owner')
assert.equal(solve(g,[{...a,kind:'contact-ambiguu'}]).reason,'shared-ink')
assert.deepEqual(solve(g,[dot(1,2)]).totals,['1/1','11/8'])
const chord={issues:[],events:[{...event(1,1),heads:[1,2]}]}
assert.deepEqual(solve(chord,[a,{...b,stems:[1]}]).totals,['1/2','3/4'])
assert.equal(solve(chord,[a,{...b,stems:[1],dots:2}]).reason,'chord-disagreement')
assert.deepEqual(solve({issues:[],events:[event(1,80)]},[a]).totals,['1/'+(1n<<80n),'3/'+(1n<<81n)])
// Exhaustive independent check with integer units of 1/32 quarter.
let checks=0
for(let n=1;n<=7;n++){
	const events=Array.from({length:n},(_,i)=>event(i,1+i%3))
	const signals=events.map((e,i)=>dot(i,1+i%2))
	const sums=new Map()
	for(let bits=0;bits<2**n;bits++){
		const ds=signals.map((t,i)=>bits>>i&1?t.dots:0)
		const total=ds.reduce((v,d,i)=>v+[1,1.5,1.75][d]*32/2**events[i].beams.length,0)
		if(!sums.has(total))sums.set(total,events.map(()=>new Set()))
		ds.forEach((d,i)=>sums.get(total)[i].add(d))
	}
	const group={events,issues:[]}
	assert.equal(solve(group,signals).totals.length,sums.size)
	for(const [sum,ref] of sums){
		const result=solve(group,signals,sum+'/32')
		result.events.forEach((t,i)=>assert.deepEqual(new Set(t.options.map(q=>q.dots)),ref[i]))
		checks++
	}
}
console.log({checks})
