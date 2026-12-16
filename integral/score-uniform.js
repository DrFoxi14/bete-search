'use strict'
const {coexist}=require('./score-coexist')
// Conditional on adjacent complete measures with no meter change.
// Keep both readings if the maximal-level trial has a different total.
function uniform(m,v,o,chain,readings){
	if(chain.ids.length<2||readings.length!==chain.ids.length)return null
	const spans=chain.ids.map(i=>v.systems[i])
	const starts=new Set(spans.map(t=>t.bars[0])),ends=new Set(spans.map(t=>t.bars[1]))
	if(starts.size!==spans.length||ends.size!==spans.length)return null
	const roots=[...starts].filter(i=>!ends.has(i))
	if(roots.length!==1)return null
	let cursor=roots[0]
	const order=[]
	while(starts.has(cursor)){
		const s=spans.find(t=>t.bars[0]===cursor)
		order.push(s)
		cursor=s.bars[1]
	}
	if(order.length!==spans.length)return null
	const staves=s=>s.sides.map(i=>v.sides[i].staff).sort((a,b)=>a-b).join()
	if(!spans.every(t=>staves(t)===staves(spans[0])))return null
	const domains=new Map()
	let common=null
	for(const s of spans)for(const i of s.sides){
		const side=v.sides[i],entries=o.sides[i].readings.filter(t=>t.events?.length&&t.events.length===side.events.length)
		const ticks=new Set(entries.map(t=>side.options[t.option].ticks))
		common=common===null?ticks:new Set([...common].filter(t=>ticks.has(t)))
		domains.set(i,entries)
	}
	if(common?.size!==1)return null
	const [ticks]=common
	const previous=readings.filter(t=>t.result.witnesses[0].ticks!==ticks)
	if(!previous.length||previous.length===readings.length)return null
	const next=[]
	for(const t of readings){
		if(!previous.includes(t)){
			if(t.result.witnesses[0].parts.some(p=>!domains.get(p.index).some(q=>q.option===p.readings[0].option)))return null
			next.push(t)
			continue
		}
		const system=v.systems[t.id],parts=[]
		for(const i of system.sides){
			const side=v.sides[i],matches=domains.get(i).filter(q=>side.options[q.option].ticks===ticks)
			if(matches.length!==1)return null
			const {option,events}=matches[0]
			if(events.some(e=>m.vars[e.id].choices[e.pick].revise?.length))return null
			const sequence=events.map(e=>{
				const a=m.vars[e.id],q=a.choices[e.pick]
				return {...e,kind:a.kind,ref:a.ref,heads:q.heads||a.heads||[],dots:q.d,flags:q.flag,beams:a.kind==='stem'?q.count:0}
			})
			parts.push({index:i,staff:side.staff,readings:[{option,events:sequence}]})
		}
		next.push({id:t.id,source:'uniform',assumptions:[...v.assumptions,'local-monophony','complete-inventory','constant-meter'],
			result:{unique:true,bars:system.bars,witnesses:[{ticks,parts}],review:[]}})
	}
	const witnesses=coexist(v,chain,next)
	if(!witnesses.length)return null
	return {ticks,readings:next,witnesses,previous,order:order.map(t=>t.bars)}
}
module.exports={uniform}
