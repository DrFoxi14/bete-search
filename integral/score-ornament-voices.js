'use strict'
const {blocksFor}=require('./score-voice-forks')
// Each listed event belongs to one voice. An ornamental reading advances
// neither written clock. Performance time is left unspecified. Name voices
// by the first timed event to avoid the global swap of lane names.
function partitions(events,blocks,eligible){
	const out=[],lane=[],assigned=new Map(),ornaments=[]
	function visit(k,a,b){
		if(k===events.length){
			if(a!==b||a===0n)return
			const anchors=[]
			for(const j of ornaments){
				const choices=[]
				for(const voice of [0,1]){
					const i=lane.findIndex((v,i)=>i>j&&v===voice)
					if(i>=0&&events[i].kind==='stem')choices.push({voice,anchor:events[i].id})
				}
				if(!choices.length)return
				anchors.push({id:events[j].id,nominal:events[j].ticks,performed:null,choices})
			}
			out.push({ticks:String(a),lanes:lane.join(''),anchors})
			return
		}
		const block=blocks[k],prior=assigned.get(block)
		if(eligible.has(events[k].id)&&blocks.indexOf(block)===blocks.lastIndexOf(block)){
			lane.push('o')
			ornaments.push(k)
			visit(k+1,a,b)
			ornaments.pop()
			lane.pop()
		}
		for(const v of a<b?[0]:a>b?[1]:a===0n?[0]:[0,1]){
			if(prior!==undefined&&prior!==v)continue
			const ticks=BigInt(events[k].ticks)
			if(ticks<=0n)throw Error('Inactive event')
			assigned.set(block,v)
			lane.push(v)
			visit(k+1,v===0?a+ticks:a,v===1?b+ticks:b)
			lane.pop()
			if(prior===undefined)assigned.delete(block)
		}
	}
	visit(0,0n,0n)
	return out
}
function ornamentVoices(m,model){
	const rows=m.rows.filter(t=>t.kind==='incidence'),sides=[]
	for(const [index,s] of model.sides.entries()){
		if(!s.events.some(i=>m.vars[i].retained.some(k=>m.vars[i].choices[k].flag)))continue
		const readings=[]
		for(const {option,events} of s.readings){
			const eligible=new Set()
			const marks=events.map(e=>{
				const t=m.vars[e.id],q=t.choices[e.pick]
				if(t.kind==='stem'&&q.flag&&!q.count&&!q.unlinked&&!q.revise?.length&&t.heads.length===1)eligible.add(e.id)
				return {id:e.id,kind:t.kind,ticks:e.ticks}
			})
			const blocks=blocksFor(s,s.options[option],rows)
			const variants=partitions(marks,blocks,eligible)
			const required=[...eligible].filter(id=>variants.length&&variants.every(t=>t.anchors.some(a=>a.id===id)))
			readings.push({option,eligible:[...eligible],variants,required})
		}
		const viable=readings.filter(t=>t.variants.length)
		const required=s.events.filter(i=>viable.length&&viable.every(t=>t.required.includes(i)))
		const totals=[...new Set(viable.flatMap(t=>t.variants.map(q=>q.ticks)))]
		sides.push({index,staff:s.staff,bars:s.bars,readings,required,totals})
	}
	return {unit:m.unit,conditional:true,reconstructed:false,sides,
		assumptions:['two-disjoint-voices','ordered-timed-onsets','equal-complete-clocks','active-beams-stay-in-one-voice',
			'isolated-flagged-notes-may-ornament-next-note','ornaments-outside-written-clock']}
}
module.exports={partitions,ornamentVoices}
