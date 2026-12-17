'use strict'
// Store the old and new interpretations by graph reference. Variable indices
// are transient. Reading indices below are local to one stored inventory.
function snapshot(m,model){
	const sides=model.sides.map((s,i)=>{
		const support={}
		for(const key of ['parallel','uniform']){
			const {ticks}=model[key].find(t=>t.ids.includes(i))
			support[key]=s.readings.flatMap((q,j)=>ticks.includes(s.options[q.option].ticks)?[j]:[])
		}
		const readings=s.readings.map(q=>q.events.map(e=>{
			const v=m.vars[e.id]
			return {kind:v.kind,ref:v.ref,onset:e.onset,ticks:e.ticks,choice:v.choices[e.pick]}
		}))
		return {staff:s.staff,bars:s.bars,readings,support}
	})
	return {unit:m.unit,sides}
}
function signatures(side,scale,key){
	if(!side)return null
	const indices=key==='local'?side.readings.map((_,i)=>i):side.support[key]
	const values=indices.map(i=>JSON.stringify(side.readings[i].map(e=>{
		const ticks=String(BigInt(e.ticks)*scale),onset=String(BigInt(e.onset)*scale)
		return {...e,onset,ticks,choice:{...e.choice,ticks}}
	})))
	return [...new Set(values)].sort()
}
function compare(before,after,signals,sources=['pen-header-column','pen-clef-column']){
	const hypotheses=signals.filter(t=>sources.includes(t.source))
	const stems=hypotheses.flatMap(t=>t.prior.stems.map(s=>s.id))
	const key=t=>[t.staff,...t.bars].join('/')
	const old=new Map(before.sides.map(s=>[key(s),s])),now=new Map(after.sides.map(s=>[key(s),s]))
	const intervals=[]
	for(const k of new Set([...old.keys(),...now.keys()])){
		const a=old.get(k),b=now.get(k),changed=[],uniqueAfterOnly=[]
		for(const mode of ['local','parallel','uniform']){
			const x=signatures(a,BigInt(after.unit),mode),y=signatures(b,BigInt(before.unit),mode)
			if(JSON.stringify(x)===JSON.stringify(y))continue
			changed.push(mode)
			if(y?.length===1&&x?.length!==1)uniqueAfterOnly.push(mode)
		}
		if(!changed.length)continue
		const {staff,bars}=a||b
		const removed=stems.filter(id=>a?.readings.some(es=>es.some(e=>e.kind==='stem'&&e.ref===id)))
		intervals.push({staff,bars,removed,before:a??null,after:b??null,changed,uniqueAfterOnly})
	}
	return {conditional:true,reconstructed:false,stems,units:[before.unit,after.unit],intervals}
}
module.exports={snapshot,compare}
