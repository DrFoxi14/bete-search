'use strict'
const {blocksFor,schedules}=require('./score-voice-forks')
// Keep a factorized domain of schedules per staff and common clock.
// The time origin is relative to the pair of shared boundaries.
function clocks(m,group,revision=null){
	const {incidence,lines,solutions}=group
	if(!lines.every(s=>s.bars.join()===lines[0].bars.join()))return []
	const rows=m.rows.filter(t=>t.kind==='incidence')
	const out=[]
	for(const [index,s] of solutions.entries()){
		if(s.requests.length)continue
		const parts=lines.map((l,i)=>l.readings[s.picks[i]].events)
		if(revision){
			const pick=id=>incidence.picks[s.choice][incidence.ids.indexOf(id)]
			const active=[revision.base,revision.extra].every(ref=>{
				const id=incidence.ids.find(i=>m.vars[i].kind==='beam'&&m.vars[i].ref===ref)
				if(id===undefined)return false
				const q=m.vars[id].choices[pick(id)]
				return q.take===1&&q.omitStem==null&&!q.splice&&!q.acrossPaper
			})
			if(!active)continue
			const owner=parts.findIndex(seq=>seq.some(e=>m.vars[e.id].kind==='stem'&&m.vars[e.id].ref===revision.stem))
			if(owner<0)continue
			const event=parts[owner].find(e=>m.vars[e.id].kind==='stem'&&m.vars[e.id].ref===revision.stem)
			const q=m.vars[event.id].choices[event.pick]
			if(q.count!==1||q.flag||q.unlinked||q.hollow||q.revise?.length||BigInt(event.ticks)%2n)continue
			parts[owner]=parts[owner].map(e=>e===event?{...e,ticks:String(BigInt(e.ticks)/2n)}:e)
		}
		const events=parts.flatMap(es=>es.map(e=>e.id))
		const roots=blocksFor({ids:incidence.ids,events},{picks:incidence.picks[s.choice]},rows)
		const block=new Map(events.map((id,j)=>[id,roots[j]]))
		const owners=new Map()
		// A cross-staff voice would need a single global clock assignment.
		// This branch handles only beams wholly within one staff.
		if(parts.some((seq,i)=>seq.some(e=>{
			const k=block.get(e.id)
			if(owners.has(k))return owners.get(k)!==i
			owners.set(k,i)
			return false
		})))continue
		const domains=parts.map(seq=>schedules(seq.map(t=>t.ticks),seq.map(t=>block.get(t.id))))
		for(const ticks of new Set(domains[0].map(t=>t.ticks))){
			const options=domains.map(list=>list.filter(t=>t.ticks===ticks).map(t=>t.lanes))
			if(options.every(list=>list.length)&&options.some(list=>list.some(word=>/[01]/.test(word))))
				out.push({index,ticks,options})
		}
	}
	return out
}
function reviewClocks(input,im,m,trial){
	const refs=new Set(trial.groups.flatMap(g=>g.incidence.ids.filter(i=>m.vars[i].kind==='stem').map(i=>m.vars[i].ref)))
	const proofs=refs.size?require('./pen-terminal-pair').terminals(input,im,refs):[]
	const groups=trial.groups.map(g=>{
		const baseline=clocks(m,g)
		const revisions=[]
		for(const proof of proofs){
			const variants=clocks(m,g,proof).filter(v=>!baseline.some(t=>t.index===v.index&&t.ticks===v.ticks))
			if(variants.length)revisions.push({proof,variants})
		}
		return {baseline,revisions}
	})
	return {conditional:true,reconstructed:false,groups,assumptions:['one-or-two-voices','ordered-onsets','one-staff-per-beam','equal-complete-clocks','hypothetical-extra-terminal-contact']}
}
module.exports={clocks,reviewClocks}
