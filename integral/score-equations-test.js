'use strict'
const assert=require('node:assert/strict')
const {solve,conflict,subsystem}=require('./score-equations')
const {resolve}=require('./score-system')
let seed=173
const next=n=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return (seed>>>8)%n}
function check(sizes,rows){
	const cs=solve(sizes,rows)
	assert.deepEqual(cs.flatMap(c=>c.ids).sort((a,b)=>a-b),sizes.map((_,i)=>i))
	for(const c of cs){
		const oracle=c.ids.map(()=>new Set())
		let found=false
		const fits=w=>c.rows.every(j=>rows[j].terms.reduce((s,t)=>s+t.values[w[c.ids.indexOf(t.id)]],0n)===rows[j].target)
		function walk(w){
			if(w.length===c.ids.length){
				if(fits(w)){
					found=true
					w.forEach((v,k)=>oracle[k].add(v))
				}
				return
			}
			for(let v=0;v<sizes[c.ids[w.length]];v++)walk([...w,v])
		}
		walk([])
		assert.equal(!!c.witnesses.length,found)
		assert.deepEqual(c.support,oracle.map(t=>[...t].sort((a,b)=>a-b)))
		assert(c.witnesses.every(fits))
		if(!found){
			const core=conflict(sizes,rows,c)
			if(core.empty.length){assert(core.empty.every(i=>!sizes[i]));continue}
			assert(!subsystem(sizes,rows,core.rows))
			for(const j of core.rows)assert(subsystem(sizes,rows,core.rows.filter(i=>i!==j)))
		}
	}
}
for(let n=0;n<1000;n++){
	const sizes=Array.from({length:1+next(6)},()=>1+next(3))
	const rows=Array.from({length:next(7)},()=>({target:BigInt(next(5)-2),
		terms:sizes.flatMap((size,id)=>next(2)?[{id,values:Array.from({length:size},()=>BigInt(next(5)-2))}]:[])}))
	check(sizes,rows)
}
check([0,2],[])
const pair=(a,b)=>({target:1n,terms:[a,b].map(id=>({id,values:[0n,1n]}))})
check([2,2,2],[pair(0,1),pair(1,2),pair(2,0)])
const relations={frame:{d:[1,0]},staves:[{id:0},{id:1}],symbols:[],beams:[],
	barlines:[0,1].map(id=>({id,U:id*10,staves:[0,1]})),
	heads:[0,1].map(id=>({id,x:5,y:id,stems:[id],staff:id,hollow:false})),
	stems:[0,1].map(id=>({id,staff:id,heads:[id],beams:[],beamCount:0})),
	signals:[{kind:'punct-ambiguu',heads:[0],stems:[0],dots:1}]}
const run=()=>resolve({relations,res:{graph:{edges:[]}}})
assert.deepEqual(run().components[0].support,[[0],[0]])
relations.heads[1].hollow=true
assert(!run().components[0].witnesses.length)
relations.heads.push({id:2,x:12,y:0,staff:0,stems:[]})
assert(!run().spans[0].reasons.length)
relations.heads[2].x=4
assert(run().spans[0].reasons.includes('open-ownership'))
console.log('1000 exhaustive systems, odd cycle, empty domain and synchronized measures OK')
relations.heads.pop()
relations.heads[1].hollow=false
relations.signals=[]
relations.barlines=[]
relations.stems[0].alternatives=[{beamCount:1,source:'unresolved'}]
assert.deepEqual(run().components[0].support,[[0]])
const open=resolve({relations,res:{graph:{edges:[]}}},true)
assert.deepEqual(open.components[0].support,[[0,1]])
assert.equal(open.vars[0].choices[1].unlinked,1)
relations.beams=[{id:7,stems:[0,1]}]
for(const s of relations.stems)s.beams=[7]
relations.stems[1].beamCount=1
const linked=run()
assert.deepEqual(linked.components[0].support,[[1],[1],[0]])
assert(linked.vars.every(v=>v.kind==='beam'||v.duration===null))
relations.heads[1].hollow=true
const before=structuredClone(relations)
assert(!run().components[0].witnesses.length)
const revise=resolve({relations,res:{graph:{edges:[]}}},true,true)
assert.deepEqual(revise.components[0].support,[[1],[1],[0]])
assert.deepEqual(revise.vars[2].choices[0].revise,[1])
assert.deepEqual(relations,before)
relations.heads[1].stems.push(2)
assert(!resolve({relations,res:{graph:{edges:[]}}},true,true).components[0].witnesses.length)
relations.heads[1].stems.pop()
relations.heads.push({id:2,x:5,y:1,staff:1,stems:[1],hollow:false})
relations.stems[1].heads.push(2)
relations.stems[1].beamCount=0
relations.stems[1].beams=[]
relations.stems[0].beams=[]
relations.beams=[]
const mixed=resolve({relations,res:{graph:{edges:[]}}},true,true)
assert.deepEqual(mixed.vars[1].choices.map(t=>t.revise),[[1],[2]])
relations.heads.pop()
relations.stems[1].heads.pop()
relations.heads[1].hollow=false
relations.stems[0].alternatives=[]
relations.barlines=[0,1].map(id=>({id,U:id*10,staves:[0,1]}))
relations.signals=[{kind:'punct-ambiguu',heads:[0],stems:[0],dots:1}]
const guarded=resolve({relations,res:{graph:{edges:[]}}},true,true)
assert.deepEqual(guarded.components[0].support,[[0],[0]])
assert.deepEqual(guarded.vars[0].retained,[0,1])
assert.deepEqual(guarded.vars[0].excludedOnlyBySynchrony,[1])
