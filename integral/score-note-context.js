'use strict'
const {context}=require('./pen-note-context')
function review(input,evidence,model,voices){
	const graph=context(input)
	const events=evidence.map(e=>{
		const s=graph.stems.find(s=>s.id===e.stem)
		const heads=graph.heads.filter(h=>s.heads.includes(h.id))
		const search=[]
		if(s.seekHead)search.push('head')
		if(s.conflicts.length)search.push('ownership')
		if(e.options.some(o=>o.unlinked))search.push('beam-contact')
		if(!s.group.length)search.push(e.options.some(o=>o.flag)?'flag-level':'free-end')
		return {stem:e.stem,heads:s.heads,search,group:s.group,signs:heads.flatMap(h=>h.before),
			dots:heads.flatMap(h=>h.after),lines:heads.flatMap(h=>h.lines),duration:null}
	})
	const intervals=voices.systems.map(system=>{
		const sides=system.sides.map(i=>voices.sides[i])
		const totals=sides.map(s=>new Set(s.options.map(o=>o.ticks)))
		const requests=[]
		for(const [i,s] of sides.entries()){
			const peers=totals.filter((_,k)=>k!==i)
			if(!peers.length)continue
			for(const ticks of peers[0]){
				if(totals[i].has(ticks)||!peers.every(p=>p.has(ticks)))continue
				const stems=s.events.map(j=>model.vars[j]).filter(t=>t.kind==='stem').map(t=>t.ref)
				requests.push({staff:s.staff,ticks,stems,inspect:events.filter(e=>stems.includes(e.stem)&&e.search.length).map(e=>e.stem)})
			}
		}
		return {bars:system.bars,requests}
	})
	return {graph,events,intervals,conditional:true,reconstructed:false}
}
module.exports={review}
