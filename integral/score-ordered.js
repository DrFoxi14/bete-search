'use strict'
const {queries}=require('./score-distinguish')
// A partition witness groups blocks by duration. Reconstruct a conditional
// sequence only when the staff intervals establish a strict total order.
function sequence(m,side,option){
	if(option.voices.length!==1)return null
	const ids=[...option.voices[0]].sort((a,b)=>m.vars[a].lo-m.vars[b].lo)
	const events=[]
	let end=-Infinity,time=0n
	for(const id of ids){
		const t=m.vars[id],pick=option.picks[side.ids.indexOf(id)]
		if(!Number.isFinite(t.lo)||!Number.isFinite(t.hi)||t.lo<=end||t.hi<t.lo)return null
		if(!t.retained.includes(pick))throw Error('Unsupported event')
		const ticks=BigInt(t.choices[pick].ticks)
		if(ticks<=0n)throw Error('Inactive event in sequence')
		events.push({id,pick,onset:String(time),ticks:String(ticks)})
		time+=ticks
		end=t.hi
	}
	if(String(time)!==option.ticks)throw Error('Inconsistent voice total')
	return events
}
function ordered(m,v){
	const sides=v.sides.map((s,index)=>{
		const supported=new Set()
		for(const chain of v.timeline.chains)for(const [j,id] of chain.ids.entries()){
			const k=v.systems[id].sides.indexOf(index)
			if(k<0)continue
			for(const solution of chain.solutions)for(const pick of solution.intervals[j].support[k])supported.add(pick)
		}
		const readings=[]
		for(const option of supported){
			const o=s.options[option]
			if(o.voices.length!==1)continue
			readings.push({option,events:sequence(m,s,o)})
		}
		return {staff:s.staff,bars:s.bars,readings,groups:queries(m,readings)}
	})
	return {conditional:true,reconstructed:false,unit:m.unit,sides}
}
module.exports={sequence,ordered}
