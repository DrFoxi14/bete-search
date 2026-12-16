'use strict'
const {solveIntervals}=require('./score-time')
const {covers}=require('./score-joint-reading')
// A separate trial for each still-open interval. Only whole ordered
// single-voice inventories participate. Prior choices and clocks stay fixed.
function partial(m,v,o,chain,prior,id,across=[]){
	const system=v.systems[id],omit=new Set(across.map(t=>t.stem))
	const previous=new Set(prior.readings.flatMap(t=>v.systems[t.id].sides))
	const seen=new Set(prior.witnesses.flatMap(w=>w.events.map(e=>e.id)))
	const slots=system.sides.map(index=>{
		const s=v.sides[index],domain=o.sides[index].readings.filter(t=>t.events?.length===s.events.length)
		const marked=domain.filter(t=>t.events.every(e=>covers(m.vars[e.id],e.pick,omit.has(m.vars[e.id].ref))))
		return {index,staff:s.staff,domain,marked}
	})
	const result={id,bars:system.bars,conditional:true,reconstructed:false,solutions:[],parts:[]}
	for(const {index,domain} of slots){
		if(!domain.length)return {...result,reason:'no-complete-order'}
		for(const e of v.sides[index].events){
			if(seen.has(e))return {...result,reason:'shared-onset-needs-review'}
			seen.add(e)
		}
	}
	const position=chain.ids.indexOf(id)
	for(const [base,w] of prior.witnesses.entries()){
		const fixed=new Map()
		chain.ids.forEach((i,k)=>v.systems[i].sides.forEach((index,j)=>{
			if(previous.has(index))fixed.set(index,w.intervals[k].options[j])
		}))
		const systems=v.systems.map((s,i)=>chain.ids.includes(i)?{...s,common:[{ticks:w.intervals[chain.ids.indexOf(i)].ticks}]}:s)
		const map=v.sides.map((s,i)=>fixed.has(i)?[fixed.get(i)]:s.options.map((_,j)=>j))
		for(const q of slots)map[q.index]=q.domain.map(t=>t.option)
		const solve=()=>{
			const sides=v.sides.map((s,i)=>({...s,options:map[i].map(j=>s.options[j])}))
			return solveIntervals({systems,sides},chain.ids,chain.links)[0]
		}
		const open=solve()
		if(!open)continue
		const active=[]
		for(const [j,q] of slots.entries()){
			const supported=open.intervals[position].support[j].map(k=>map[q.index][k])
			const marked=q.marked.map(t=>t.option).filter(k=>supported.includes(k))
			if(!marked.length)continue
			active.push(q.index)
			map[q.index]=marked
		}
		const joint=solve()
		if(!joint)continue
		const at=joint.intervals[position]
		result.solutions.push({base,ticks:at.ticks,active,tuples:joint.optionTuples,
			options:joint.intervals.map((t,k)=>t.witness.map((p,j)=>map[v.systems[chain.ids[k]].sides[j]][p])),
			support:at.support.map((a,j)=>a.map(k=>map[slots[j].index][k]))})
	}
	if(!result.solutions.length)return {...result,reason:'no-joint-support'}
	const project=solutions=>slots.map(({index,staff,domain},j)=>{
		const supported=new Set(solutions.flatMap(t=>t.support[j]))
		const readings=domain.filter(t=>supported.has(t.option))
		return {index,staff,readings,unique:readings.length===1,allLevels:solutions.every(t=>t.active.includes(index))}
	})
	result.parts=project(result.solutions)
	// Equal-duration scenario only for intervals sharing actual staves.
	const anchors=prior.readings.filter(t=>v.systems[t.id].sides.some(i=>slots.some(p=>p.staff===v.sides[i].staff)))
	const times=new Set(anchors.map(t=>t.result.witnesses[0].ticks))
	if(times.size===1){
		const [ticks]=times,matching=result.solutions.filter(q=>q.ticks===ticks)
		result.repeated={ticks,anchors:anchors.map(t=>t.id),parts:matching.length?project(matching):[]}
	}
	return result
}
module.exports={partial}
