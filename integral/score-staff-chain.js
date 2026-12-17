'use strict'
const {candidates}=require('./pen-staff-chain')
const {resolve}=require('./score-system')
function project(base,trial){
	const r=base.relations,heads=r.heads.slice(),stems=r.stems.slice()
	const headStem=r.links.headStem.slice(),unexplained=r.unexplained.slice()
	for(const q of trial.claims){
		const si=stems.findIndex(s=>s.id===q.stem),s=stems[si]
		if(s?.staff!==q.original||s.heads.length!==q.heads.length||!q.heads.every(i=>s.heads.includes(i)))throw Error('Stale staff chain')
		stems[si]={...s,staff:q.staff,u:null,vTop:null,vBottom:null,hypothesis:true}
		for(const id of q.heads){
			const i=heads.findIndex(h=>h.id===id),h=heads[i]
			const j=headStem.findIndex(t=>t.stemId===q.stem&&t.headId===id)
			if(j<0||!h)throw Error('Missing staff chain contact')
			if(h.staff!==q.staff){
				heads[i]={...h,staff:q.staff,pos:null,v:null,u:null,duration:null,hypothesis:true}
				headStem[j]={...headStem[j],pos:null,v:null,hypothesis:true}
			}else heads[i]={...h,duration:null,hypothesis:true}
		}
		for(const line of q.lines)for(const arm of line.arms){
			const i=unexplained.findIndex(t=>t.kind==='trăsătură'&&t.id===arm.id),t=unexplained[i]
			if(!t?.edges.includes(arm.edge)||t.ledgerHeads?.some(id=>!line.heads.includes(id)))throw Error('Competing ledger owner')
			unexplained[i]={...t,class:'linie-suplimentară',staves:[q.staff],measures:[],ledgerHeads:line.heads,hypothesis:true}
		}
	}
	return {...base,relations:{...r,heads,stems,links:{...r.links,headStem},unexplained}}
}
function review(input,im){
	const trial={conditional:true,reconstructed:false,claims:candidates(input,im)}
	if(!trial.claims.length)return trial
	const model=resolve(project(input,trial),true,true)
	for(const q of trial.claims){
		const v=model.vars.find(t=>t.kind==='stem'&&t.ref===q.stem)
		q.duration=null
		q.unit=String(model.unit)
		q.readings=v.retained.map(i=>({ticks:String(v.choices[i].ticks),dots:v.choices[i].d}))
		q.conflicts=model.open.filter(t=>t.ref===q.stem&&t.staff===q.staff)
	}
	return trial
}
module.exports={review,project}
