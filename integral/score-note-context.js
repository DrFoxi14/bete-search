'use strict'
const {context}=require('./pen-note-context')
const {join}=require('./score-voices')
// Counterfactual arithmetic only. An event's replacement duration need
// not be supported by ink or compatible with its beam group.
function residuals(model,side,ticks){
	const groups=new Map()
	for(const [index,o] of side.options.entries()){
		if(o.voices.length!==1)continue
		const delta=BigInt(ticks)-BigInt(o.ticks)
		if(!groups.has(o.ticks))groups.set(o.ticks,{from:o.ticks,delta:String(delta),options:[],inspect:new Map()})
		const group=groups.get(o.ticks)
		group.options.push(index)
		for(const id of side.events){
			const event=model.vars[id],pick=o.picks[side.ids.indexOf(id)]
			const before=BigInt(event.choices[pick].ticks),after=before+delta
			if(after<0n)continue
			const key=id+'/'+pick
			group.inspect.set(key,{id,pick,kind:event.kind,ref:event.ref,required:String(after)})
		}
	}
	return [...groups.values()].map(g=>({...g,inspect:[...g.inspect.values()]}))
}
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
		const requests=[]
		for(const [i,s] of sides.entries()){
			const peers=sides.filter((_,k)=>k!==i)
			if(!peers.length)continue
			for(const {ticks,witness} of join(peers)){
				if(s.options.some(o=>o.ticks===ticks))continue
				const stems=s.events.map(j=>model.vars[j]).filter(t=>t.kind==='stem').map(t=>t.ref)
				requests.push({staff:s.staff,ticks,stems,witness,mono:residuals(model,s,ticks),inspect:events.filter(e=>stems.includes(e.stem)&&e.search.length).map(e=>e.stem)})
			}
		}
		return {bars:system.bars,requests}
	})
	return {graph,events,intervals,unit:model.unit,conditional:true,reconstructed:false}
}
module.exports={review,residuals}
