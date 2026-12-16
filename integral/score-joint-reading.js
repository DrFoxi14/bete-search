'use strict'
const {solveIntervals}=require('./score-time')
// Counterfactual only. Every event and every proposed level is present.
// Incompatible proposals make this branch empty. Never rank by sum.
function covers(t,pick){
	const choice=t.choices[pick]
	if(!choice||choice.reading==='unassigned'||choice.revise?.length)return false
	if(t.kind==='rest')return choice.reading==null||choice.reading==='rest'
	return t.choices.every(q=>q.reading==='unassigned'||q.revise?.length||
		(q.flag<=choice.flag&&q.count<=choice.count&&q.d<=choice.d))
}
function joint(m,v,ordered){
	const results=[]
	for(const chain of v.timeline.chains)for(const id of chain.ids){
		const system=v.systems[id]
		const sides=v.sides.map((s,i)=>{
			if(!system.sides.includes(i))return s
			const options=ordered.sides[i].readings.flatMap(({option,events})=>{
				if(!events||events.length!==s.events.length||!events.every(e=>covers(m.vars[e.id],e.pick)))return []
				return [{...s.options[option],option,events}]
			})
			return {...s,options}
		})
		const solutions=solveIntervals({...v,sides},chain.ids,chain.links)
		const variants=new Map(),index=chain.ids.indexOf(id)
		for(const solution of solutions){
			const interval=solution.intervals[index]
			const key=JSON.stringify(interval.support)
			if(variants.has(key))continue
			const parts=system.sides.map((i,k)=>{
				const s=sides[i]
				const readings=interval.support[k].map(pick=>{
					const o=s.options[pick]
					const events=o.events.map(e=>{
						const t=m.vars[e.id],c=t.choices[e.pick]
						return {...e,kind:t.kind,ref:t.ref,heads:t.heads||[],dots:c.d,flags:c.flag,beams:t.kind==='stem'?c.count:0}
					})
					return {option:o.option,events}
				})
				return {index:i,staff:s.staff,readings}
			})
			variants.set(key,{ticks:interval.ticks,parts})
		}
		const witnesses=[...variants.values()]
		const unique=witnesses.length===1&&witnesses[0].parts.every(p=>p.readings.length===1)
		results.push({bars:system.bars,unique,witnesses})
	}
	return {unit:m.unit,assumptions:[...v.assumptions,'local-monophony','all-listed-events','all-proposed-rhythmic-levels'],
		conditional:true,reconstructed:false,results}
}
module.exports={joint,covers}
