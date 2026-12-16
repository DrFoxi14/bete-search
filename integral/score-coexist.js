'use strict'
const {clock,solveIntervals}=require('./score-time')
// Pin complete, individually witnessed sides. Two intervals may reference
// the same event at different relative offsets, even with identical picks.
function coexist(v,chain,readings){
	const chosen=new Map(),origins=new Map(),equalities=[]
	for(const {id,result} of readings){
		if(!chain.ids.includes(id)||!result.unique||result.bars.join()!==v.systems[id].bars.join())throw Error('Invalid interval')
		const [start]=result.bars
		const parts=result.witnesses[0].parts
		if(parts.map(p=>p.index).join()!==v.systems[id].sides.join())throw Error('Incomplete interval')
		for(const p of parts){
			const [r]=p.readings
			if(chosen.has(p.index)&&chosen.get(p.index)!==r.option)return []
			chosen.set(p.index,r.option)
			for(const e of r.events){
				const old=origins.get(e.id)
				if(old){
					if(old.pick!==e.pick||old.ticks!==e.ticks)return []
					equalities.push({bars:[old.start,start],ticks:String(BigInt(old.onset)-BigInt(e.onset))})
				}else origins.set(e.id,{...e,start})
			}
		}
	}
	const sides=v.sides.map((s,i)=>chosen.has(i)?{...s,options:[s.options[chosen.get(i)]]}:s)
	const out=[]
	for(const sol of solveIntervals({...v,sides},chain.ids,chain.links)){
		const proof=clock(chain.links,[...sol.intervals,...equalities])
		if(!proof)continue
		const time=new Map(proof.time)
		const events=[...origins.values()].map(({start,...e})=>({...e,start,
			absolute:String(BigInt(time.get(start))+BigInt(e.onset)*BigInt(proof.scale))}))
		const intervals=sol.intervals.map((t,k)=>({bars:t.bars,ticks:t.ticks,
			options:t.witness.map((pick,j)=>chosen.get(v.systems[chain.ids[k]].sides[j])??pick)}))
		out.push({proof,intervals,events})
	}
	return out
}
module.exports={coexist}
// Report counterfactual totals supported by every staff except one.
// A difference is a search request, never evidence for a new event.
function diagnose(v,o,id){
	const s=v.systems[id]
	const parts=s.sides.map(index=>{
		const side=v.sides[index]
		const mono=[...new Set(side.options.filter(t=>t.voices.length===1).map(t=>t.ticks))]
		const ordered=o.sides[index].readings.filter(t=>t.events)
		const complete=ordered.filter(t=>t.events.length===side.events.length)
		return {index,staff:side.staff,mono,ordered:ordered.length,complete:complete.length}
	})
	const totals=[...new Set(parts.flatMap(t=>t.mono))],requests=[]
	for(const ticks of totals){
		const absent=parts.filter(p=>!p.mono.includes(ticks))
		if(absent.length!==1)continue
		const [p]=absent
		requests.push({index:p.index,staff:p.staff,ticks,deltas:p.mono.map(t=>String(BigInt(ticks)-BigInt(t)))})
	}
	return {id,bars:s.bars,parts,requests,commonMono:s.mono.map(t=>t.ticks)}
}
module.exports.diagnose=diagnose
