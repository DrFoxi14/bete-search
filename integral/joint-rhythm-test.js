'use strict'
const assert=require('node:assert/strict')
const {joint}=require('./joint-rhythm')
const {solveCounts}=require('./augmentation')
// Enumerate whole beam subsets and dot assignments together. Durations
// in the oracle use a common denominator independent of the production DP.
let seed=936,checks=0
function random(n){
	seed=(Math.imul(seed,1664525)+1013904223)>>>0
	return Math.floor(seed*n/4294967296)
}
function fraction(a,b){
	while(!(a%2)&&b>1){a/=2;b/=2}
	return a+'/'+b
}
for(let trial=0;trial<100;trial++){
	const n=2+random(3),m=1+random(4)
	const members=Array.from({length:n},(_,i)=>i)
	const bars=Array.from({length:m},(_,id)=>{
		const stems=members.filter(()=>random(2))
		return {id,stems:!id||!stems.length?members:stems}
	})
	const stems=members.map(id=>({id,heads:[id],beamCount:1,
		alternatives:bars.slice(1).map(b=>({beamCount:b.id+1}))}))
	const heads=members.map(id=>({id,hollow:false}))
	const signals=members.map(i=>({kind:'punct-ambiguu',stems:[i],heads:[i],items:[{kind:'mass',id:i}],dots:1+random(2)}))
	const r={stems,heads,beams:bars,signals},g={members,issues:['competing-count'],warnings:[]}
	const oracle=[]
	for(let k=1;k<2**m;k++){
		const picked=bars.filter(b=>k&(1<<b.id)),seen=new Set([0])
		for(const i of seen)for(const b of picked)if(b.stems.includes(i))for(const j of b.stems)seen.add(j)
		if(seen.size!==n)continue
		const counts=members.map(i=>picked.filter(b=>b.stems.includes(i)).length)
		for(let mask=0;mask<2**n;mask++){
			let sum=0
			const options=members.map(i=>{
				const d=mask&(1<<i)?signals[i].dots:0
				const value=(2**(d+1)-1)*2**(m+2-counts[i]-d)
				sum+=value
				return [counts[i],d,fraction(value,2**(m+2))].join()
			})
			oracle.push({options,target:fraction(sum,2**(m+2)),counts:counts.join()})
		}
	}
	for(const target of [null,oracle[random(oracle.length)].target,'1/3']){
		const result=joint(r,g,target),rows=oracle.filter(t=>!target||t.target===target)
		assert.equal(result.duration,null)
		assert.deepEqual(new Set(result.branches.map(q=>q.counts.join())),new Set(rows.map(t=>t.counts)))
		if(!rows.length)assert.equal(result.reason,'incompatible-span')
		else{
			for(const e of result.events){
				assert.equal(e.duration,null)
				assert.deepEqual(new Set(e.options.map(o=>[o.count,o.dots,o.quarter].join())),new Set(rows.map(t=>t.options[e.stem])))
			}
			for(const q of result.branches)for(const e of q.events){
				const expected=rows.filter(t=>t.counts===q.counts.join())
				assert.deepEqual(new Set(e.options.map(o=>[q.counts[e.stem],o.dots,o.quarter].join())),new Set(expected.map(t=>t.options[e.stem])))
			}
		}
		assert.deepEqual(joint({...r,stems:[...stems].reverse(),beams:[...bars].reverse(),signals:[...signals].reverse()},
			{...g,members:[...members].reverse()},target),result)
		checks++
	}
	assert.equal(joint(r,{...g,issues:['head-ownership']}),null)
	signals[1].items=signals[0].items
	assert.equal(joint(r,g).reason,'reused-ink')
}
assert.throws(()=>solveCounts([{count:-1}],[]))
console.log({checks})
