'use strict'
const {side}=require('./score-voices')
const {sequence}=require('./score-ordered')

// Solve incidence once across the union. A cross-staff beam keeps one
// decision even if the notes at its two ends have different owners.
function join(m,lanes,domains,rests=[]){
	const events=lanes.flatMap(s=>s.events)
	if(new Set(events).size!==events.length)throw Error('Repeated event in staff partition')
	const parts=m.independent.filter(c=>c.ids.some(i=>events.includes(i)))
	if(parts.some(c=>c.ids.some(i=>m.vars[i].kind!=='beam'&&!events.includes(i))))return null
	const marks=lanes.map(s=>rests.filter(t=>s.staff===t.staff&&s.bars.join()===t.bars.join()))
	const shared=side(m,null,events,true)
	const lines=lanes.map(({staff,bars})=>({staff,bars,readings:[],options:[]}))
	const cache=lines.map(()=>new Map()),solutions=[],assigned=new Map()
	function emit(){
		const orders=lanes.map((s,k)=>events.filter(i=>assigned.has(i)?assigned.get(i)===k:s.events.includes(i))
			.sort((a,b)=>m.vars[a].lo-m.vars[b].lo||a-b))
		if(orders.some((ids,k)=>!ids.length&&marks[k].length!==1||ids.some((i,j)=>j&&m.vars[ids[j-1]].hi>=m.vars[i].lo)))return
		for(const [choice,q] of shared.options.entries()){
			const picks=[]
			for(const [k,ids] of orders.entries()){
				const key=ids.map(i=>i+'='+q.picks[shared.ids.indexOf(i)]).join()
				if(!cache[k].has(key)){
					const ticks=ids.length?String(ids.reduce((v,i)=>v+BigInt(m.vars[i].choices[q.picks[shared.ids.indexOf(i)]].ticks),0n)):null
					const events=ids.length?sequence(m,shared,{...q,voices:[ids],ticks}):[]
					if(!events)throw Error('Missing staff order')
					const option=lines[k].options.length
					lines[k].options.push({ticks})
					lines[k].readings.push(ids.length?{option,events}:{option,events,measureRest:marks[k][0]})
					cache[k].set(key,option)
				}
				picks.push(cache[k].get(key))
			}
			const clocks=new Map(),silent=[]
			let compatible=true
			for(const [i,t] of lines.entries()){
				const key=t.bars.join(),time=t.options[picks[i]].ticks
				if(time===null){
					silent.push(i)
					continue
				}
				if(clocks.has(key)&&clocks.get(key)!==time)compatible=false
				clocks.set(key,time)
			}
			const requests=silent.map(i=>({lane:i,target:compatible?clocks.get(lines[i].bars.join())??null:null}))
			solutions.push({owners:domains.map(t=>assigned.get(t.id)),choice,picks,
				compatible:compatible&&silent.length?null:compatible,requests})
		}
	}
	function walk(i){
		if(i===domains.length)return emit()
		const t=domains[i]
		for(const k of t.lanes){
			assigned.set(t.id,k)
			walk(i+1)
		}
		assigned.delete(t.id)
	}
	walk(0)
	return {lines,domains,incidence:{ids:shared.ids,picks:shared.options.map(t=>t.picks)},solutions}
}
function ownership(input,im,m,model){
	const r=input.relations
	const rests=require('./pen-shared-rest').candidates(input,im)
	const candidates=model.blocked.filter(s=>s.open.some(t=>t.reason==='staff-choice'))
	const refs=s=>s.open.filter(t=>t.reason==='staff-choice').map(t=>t.ref)
	const seen=new Set(),groups=[],deferred=[]
	for(const first of candidates){
		if(seen.has(first))continue
		const linked=new Set([first])
		for(const a of linked){
			seen.add(a)
			for(const b of candidates)if(refs(a).some(i=>refs(b).includes(i)))linked.add(b)
		}
		const lanes=[...linked],domains=[],reasons=new Set()
		for(const s of lanes){
			if(s.open.some(t=>t.reason!=='staff-choice'))reasons.add('other-ownership')
			for(const reason of s.reasons)if(!['open-ownership','overlap','external-contact','empty'].includes(reason))reasons.add(reason)
		}
		for(const ref of new Set(lanes.flatMap(refs))){
			const id=m.vars.findIndex(v=>v.kind==='stem'&&v.ref===ref)
			const signals=r.signals.filter(t=>t.kind==='lectură-incidență'&&t.stems.includes(ref))
			const choices=lanes.flatMap((s,k)=>refs(s).includes(ref)?[k]:[])
			const staffs=choices.map(k=>lanes[k].staff)
			if(signals.length!==1||id<0||!m.vars[id].heads.length||new Set(staffs).size!==staffs.length||
				!choices.some(k=>lanes[k].events.includes(id))||signals[0].staves.length!==choices.length||
				!signals[0].staves.every(i=>staffs.includes(i))){
				reasons.add('incomplete-domain')
				continue
			}
			const v=m.vars[id]
			for(const k of choices){
				const [a,b]=lanes[k].bars.map(i=>r.barlines.find(t=>t.id===i).U)
				if(!Number.isFinite(v.lo)||!Number.isFinite(v.hi)||!(a<v.lo&&v.hi<b))reasons.add('boundary-contact')
			}
			domains.push({id,lanes:choices,ref,original:v.staff})
		}
		const result=reasons.size?null:join(m,lanes,domains,rests)
		if(!result&&!reasons.size)reasons.add('external-contact')
		if(result?.solutions.length)groups.push(result)
		else deferred.push({intervals:lanes.map(({staff,bars})=>({staff,bars})),reasons:reasons.size?[...reasons]:['no-complete-assignment']})
	}
	const trial={groups,deferred,rests,conditional:true,reconstructed:false,unit:m.unit,
		assumptions:[...model.assumptions,'one-owner-per-whole-chord','one-complete-voice-per-staff','listed-staff-alternatives','shared-mass-may-rest-for-whole-bar']}
	trial.clocks=require('./score-owner-clocks').reviewClocks(input,im,m,trial)
	return trial
}
module.exports={join,ownership}
