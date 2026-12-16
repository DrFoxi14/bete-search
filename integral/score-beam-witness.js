'use strict'
const {compile}=require('./score-system')
const {solve}=require('./score-equations')
// Only the peer equation may require the beam. The disputed head,
// its stem count, the metre and all synchronization rows are absent.
function forced(m,p){
	const row=m.rows.find(t=>t.kind==='incidence'&&t.stem===p.peer)
	if(!row)return
	const ids=row.terms.map(t=>t.id),vars=ids.map(i=>m.vars[i])
	const k=vars.findIndex(v=>v.kind==='beam'&&v.ref===p.beam)
	if(k<0||vars.some(v=>v.kind==='stem'&&v.ref!==p.peer))return
	const local={...row,terms:row.terms.map((t,id)=>({...t,id}))}
	const [part]=solve(vars.map(v=>v.choices.length),[local])
	if(!part.witnesses.length)return
	const support=part.support[part.ids.indexOf(k)]
	if(!support.every(i=>{
		const q=vars[k].choices[i]
		return q.take>0&&q.omitStem!==p.stem&&row.terms[k].values[i]<0n
	}))return
	return {ids,support,witness:part.witnesses[0],order:part.ids}
}
function candidates(input,im){
	const paths=require('./pen-beam-witness').paths(input,im)
	if(!paths.length)return []
	const strict=compile(input),open=compile(input,true,true),out=[]
	const rows=open.rows.filter(t=>t.kind==='incidence')
	const components=solve(open.vars.map(v=>v.choices.length),rows)
	for(const id of new Set(paths.map(p=>p.stem))){
		const proofs=[]
		for(const p of paths.filter(t=>t.stem===id)){
			const closed=forced(strict,p),relaxed=forced(open,p)
			if(closed&&relaxed)proofs.push({...p,closed,relaxed})
		}
		if(!proofs.length)continue
		const heads=proofs[0].heads
		const event=open.vars.find(t=>t.kind==='stem'&&t.ref===id)
		if(!event?.choices.length||!event.choices.every(q=>!q.hollow&&q.count>0&&heads.every(h=>q.revise?.includes(h))))continue
		// Check the joint inventory for a witness as well. A contradiction
		// elsewhere in the component must never imply a fill by vacuity.
		const eventId=open.vars.indexOf(event)
		const part=components.find(c=>c.ids.includes(eventId))
		if(!part.support[part.ids.indexOf(eventId)].some(i=>!event.choices[i].unlinked))continue
		out.push({stem:id,heads,proofs})
	}
	return out
}
function apply({relations:r},p){
	const heads=r.heads.filter(h=>p.heads.includes(h.id))
	const links=r.links.headStem.filter(t=>p.heads.includes(t.headId))
	const signals=r.signals.filter(t=>t.kind==='contradicție-umplere'&&t.stems?.includes(p.stem)&&t.heads?.every(i=>p.heads.includes(i)))
	const prior=structuredClone({heads,links,signals})
	for(const h of heads)Object.assign(h,{hollow:false,duration:null,hypothesis:true})
	for(const t of links)Object.assign(t,{hollow:false,hypothesis:true})
	r.signals=r.signals.filter(t=>!signals.includes(t))
	r.signals.push({kind:'umplere-condiționată',source:'pen-beam-witness',heads:p.heads,stems:[p.stem],proof:p,prior,hypothesis:true,
		note:'Traseul comun este cerut de o altă tijă. Interpretarea depinde de legăturile grupului. Observația vizuală rămâne în istoric.'})
}
module.exports={candidates,apply,forced}
