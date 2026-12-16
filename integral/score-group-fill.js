'use strict'
const {compile}=require('./score-system')
const {solve}=require('./score-equations')
const {forced}=require('./score-beam-witness')
const {paths}=require('./pen-beam-witness')

// Remove all fill observations together. Neither the order of projection
// nor an earlier fill decision can force the peer's beam in this model.
function neutral(input){
	const r=input.relations
	return {...input,relations:{...r,heads:r.heads.map(h=>({...h,alternatives:[...(h.alternatives||[]),{fill:'unresolved'}]}))}}
}
function candidates(input,im){
	const routes=paths(input,im,true)
	if(!routes.length)return []
	const relaxed=neutral(input)
	const models=[compile(input),compile(input,true,true),compile(relaxed),compile(relaxed,true,true)]
	const checks=models.map(m=>{
		const rows=m.rows.filter(t=>t.kind==='incidence')
		const parts=solve(m.vars.map(v=>v.choices.length),rows)
		return (stem,heads)=>{
			const id=m.vars.findIndex(v=>v.kind==='stem'&&v.ref===stem)
			if(id<0)return false
			const part=parts.find(t=>t.ids.includes(id))
			const choices=part.support[part.ids.indexOf(id)].map(i=>m.vars[id].choices[i])
			return choices.some(q=>!q.unlinked)&&choices.every(q=>q.count>0&&!q.flag&&!q.hollow&&
				!q.revise?.length&&q.reading!=='unassigned'&&heads.every(i=>(q.heads||m.vars[id].heads).includes(i)))
		}
	})
	const out=[]
	for(const id of new Set(routes.map(p=>p.stem))){
		const heads=routes.find(p=>p.stem===id).heads
		if(!checks.every(test=>test(id,heads)))continue
		const proofs=[]
		for(const p of routes.filter(t=>t.stem===id)){
			const witnesses=models.map(m=>forced(m,p))
			if(witnesses.every(Boolean))proofs.push({...p,witnesses})
		}
		if(proofs.length)out.push({stem:id,heads,proofs})
	}
	return out
}
function apply({relations:r},p){
	const heads=r.heads.filter(h=>p.heads.includes(h.id))
	const links=r.links.headStem.filter(t=>p.heads.includes(t.headId))
	const signals=r.signals.filter(t=>t.kind==='umplere-ambiguă'&&t.heads?.length&&t.heads.every(i=>p.heads.includes(i)))
	const prior=structuredClone({heads,links,signals})
	for(const h of heads){
		h.alternatives=h.alternatives.filter(a=>a.fill==null)
		Object.assign(h,{hollow:false,duration:null,hypothesis:true})
	}
	for(const link of links)Object.assign(link,{hollow:false,hypothesis:true})
	r.signals=r.signals.filter(t=>!signals.includes(t))
	r.signals.push({kind:'umplere-condiționată',source:'pen-group-fill',heads:p.heads,stems:[p.stem],proof:p,prior,hypothesis:true,
		note:'Umplere dedusă din legăturile grupului chiar cu toate observațiile de umplere retrase. Durata rămâne deschisă.'})
}
module.exports={candidates,apply,neutral}
