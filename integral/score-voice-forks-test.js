'use strict'
const assert=require('node:assert/strict')
const {schedules,blocksFor}=require('./score-voice-forks')
// Independent exhaustive oracle: enumerate all lane strings, then
// validate each complete timeline and all beam equalities.
function brute(ticks,blocks){
	const valid=[]
	for(let n=0;n<3**ticks.length;n++){
		const lanes=n.toString(3).padStart(ticks.length,'0').replaceAll('2','s')
		if(lanes.replaceAll('s','').startsWith('1'))continue
		const time=[0n,0n],assigned=new Map()
		let prev=-1n,ok=true
		for(const [i,lane] of [...lanes].entries()){
			if(lane==='s'&&time[0]!==time[1])ok=false
			const start=time[lane==='s'?0:Number(lane)]
			if(start<prev)ok=false
			prev=start
			if(lane!=='s'){
				if(assigned.has(blocks[i])&&assigned.get(blocks[i])!==lane)ok=false
				assigned.set(blocks[i],lane)
			}
			if(lane!=='1')time[0]+=BigInt(ticks[i])
			if(lane!=='0')time[1]+=BigInt(ticks[i])
		}
		if(ok&&time[0]===time[1])valid.push(lanes+'/'+time[0])
	}
	return valid.sort()
}
let cases=0
for(let n=1;n<=6;n++)for(let code=0;code<2**n;code++){
	const ticks=Array.from({length:n},(_,i)=>1+((code>>i)&1))
	for(const blocks of [ticks.map((_,i)=>i),ticks.map((_,i)=>i%2),ticks.map(()=>0)]){
		assert.deepEqual(schedules(ticks,blocks).map(t=>t.lanes+'/'+t.ticks).sort(),brute(ticks,blocks))
		cases++
	}
}
assert(schedules(['9007199254740993',2,1,1,4],[0,1,2,2,3]).some(q=>q.lanes==='s011s'&&q.ticks==='9007199254740999'))
assert.throws(()=>schedules([0],[0]))
const s={ids:[1,2,3],events:[1,2]}
const rows=[1,2].map(id=>({terms:[{id},{id:3,values:['0','-1']}]}))
assert.deepEqual(blocksFor(s,{picks:[0,0,0]},rows),[1,2])
assert.deepEqual(blocksFor(s,{picks:[0,0,1]},rows),[3,3])
console.log({cases})
