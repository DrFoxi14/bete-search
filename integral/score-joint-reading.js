'use strict'
const {solveIntervals}=require('./score-time')
// Conditional trial. Require proposed levels on active events. Isolated
// interstaff loops can remain unassigned in every trial.
// Incompatible proposals make this branch empty. Never rank by sum.
function covers(t,pick,omit=false){
	const choice=t.choices[pick]
	if(!choice||choice.reading==='unassigned'||choice.revise?.length)return false
	if(t.kind==='rest')return choice.reading==null||choice.reading==='rest'
	if(omit&&choice.unlinked)return false
	return t.choices.every(q=>omit&&q.unlinked||q.reading==='unassigned'||q.revise?.length||
		(q.flag<=choice.flag&&q.count<=choice.count&&q.d<=choice.d))
}
// Conditional alternative to maximal levels. Each beam variable in the
// side contributes once. The existing incidence equations bind every stem.
function singleTracks(m,s,option){
	return s.ids.every((id,j)=>{
		const t=m.vars[id],q=t.choices[s.options[option].picks[j]]
		if(t.kind==='beam')return q.take===1&&q.omitStem==null&&!q.acrossPaper&&!q.splice
		return !q.unlinked&&q.flagRun==null&&q.detachedRun==null
	})
}
function joint(m,v,ordered,across=[],reviewOption=null,header=false,tracks=false){
	const omitted=new Set(across.map(t=>t.stem))
	const results=[]
	for(const chain of v.timeline.chains)for(const id of chain.ids){
		const system=v.systems[id]
		const rejected=[]
		const sides=v.sides.map((s,i)=>{
			if(!system.sides.includes(i))return s
			const options=ordered.sides[i].readings.flatMap(({option,events})=>{
				if(!events)return []
				const absent=s.events.filter(id=>!events.some(e=>e.id===id))
				if(absent.some(id=>{
					const pick=s.options[option].picks[s.ids.indexOf(id)]
					const c=m.vars[id].choices[pick]
					return c.reading!=='unassigned'||!c.interstaff&&!(header&&c.header)
				}))return []
				if(header&&events.some(e=>m.vars[e.id].choices.some(c=>c.header)))return []
				if(tracks&&!singleTracks(m,s,option))return []
				const failed=events.filter(e=>{
					const t=m.vars[e.id]
					if(tracks&&t.kind==='stem'&&t.choices[e.pick].count){
						const c=t.choices[e.pick]
						return c.revise?.length||c.reading==='unassigned'||t.choices.some(q=>q.flag||q.d>c.d)
					}
					return !covers(t,e.pick,omitted.has(t.ref))
				})
				if(failed.length&&!(failed.length===1&&reviewOption?.index===i&&reviewOption.option===option)){
					if(failed.length===1)rejected.push({index:i,option,event:failed[0]})
					return []
				}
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
						return {...e,kind:t.kind,ref:t.ref,heads:c.heads||t.heads||[],...(c.revise?.length?{revise:c.revise}:{}),dots:c.d,flags:c.flag,beams:t.kind==='stem'?c.count:0}
					})
					return {option:o.option,events}
				})
				return {index:i,staff:s.staff,readings}
			})
			variants.set(key,{ticks:interval.ticks,parts})
		}
		const witnesses=[...variants.values()]
		const unique=witnesses.length===1&&witnesses[0].parts.every(p=>p.readings.length===1)
		// Retest a single disputed level while keeping every other side fixed.
		const review=[]
		if(!witnesses.length)for(const {index:i,option,event} of rejected){
			const s=sides[i],candidate=v.sides[i].options[option]
			const trial=sides.slice()
			trial[i]={...s,options:[candidate]}
			if(!solveIntervals({...v,sides:trial},chain.ids,chain.links,true).length)continue
			const t=m.vars[event.id]
			const deltas=[...new Set(t.retained.filter(j=>covers(t,j,omitted.has(t.ref)))
				.map(j=>String(BigInt(event.ticks)-BigInt(t.choices[j].ticks))))]
			review.push({staff:s.staff,index:i,option,event,kind:t.kind,ref:t.ref,heads:t.choices[event.pick].heads||t.heads||[],ticks:candidate.ticks,deltas})
		}
		results.push({bars:system.bars,unique,witnesses,review})
	}
	const optional=m.vars.some(t=>t.choices.some(c=>c.interstaff))
	const assumptions=[...v.assumptions,...(reviewOption?['one-event-review']:[]),'local-monophony']
	if(optional)assumptions.push('isolated-interstaff-loops-optional')
	assumptions.push(header?'header-candidates-inactive':optional?'all-other-listed-events':'all-listed-events')
	if(tracks)assumptions.push('one-level-per-observed-beam','no-unlinked-levels','all-proposed-dots-and-flags')
	else if(across.length)assumptions.push('local-row-beams-only','all-remaining-rhythmic-levels')
	else assumptions.push('all-proposed-rhythmic-levels')
	return {unit:m.unit,assumptions,
		conditional:true,reconstructed:false,across,results}
}
module.exports={joint,covers,singleTracks}
