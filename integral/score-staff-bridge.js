'use strict'
const {candidates}=require('./pen-staff-bridge')
const {resolve}=require('./score-system')
function project(base,trial){
	const r=base.relations,heads=r.heads.slice(),headStem=r.links.headStem.slice(),unexplained=r.unexplained.slice()
	for(const q of trial.claims){
		const i=heads.findIndex(h=>h.id===q.head),h=heads[i]
		const s=r.stems.find(s=>s.id===q.stem)
		const k=headStem.findIndex(t=>t.stemId===q.stem&&t.headId===q.head)
		if(k<0||h?.staff!==q.original||s?.heads.length!==2||!s.heads.includes(q.source)||!s.heads.includes(q.head))
			throw Error('Stale bridge')
		heads[i]={...h,staff:q.staff,pos:null,duration:null,u:null,v:null,hypothesis:true}
		headStem[k]={...headStem[k],pos:null,v:null,hypothesis:true}
		for(const [id,t] of unexplained.entries()){
			if(t.kind!=='trăsătură')continue
			if(!q.arms.some(a=>a.strokes.includes(t.id))&&!(t.ledgerHeads?.length===1&&t.ledgerHeads[0]===q.head))continue
			unexplained[id]={...t,hypothesis:true,class:'linie-suplimentară',ledgerHeads:[q.head],staves:[q.staff],measures:[]}
		}
	}
	return {...base,relations:{...r,heads,links:{...r.links,headStem},unexplained}}
}
function review(input,im){
	const trial={conditional:true,reconstructed:false,claims:candidates(input,im),
		assumptions:['chord-spans-both-staves','opposing-arms-form-ledger']}
	if(!trial.claims.length)return trial
	const model=resolve(project(input,trial),true,true)
	for(const q of trial.claims){
		const v=model.vars.find(t=>t.kind==='stem'&&t.ref===q.stem)
		q.duration=null
		q.unit=String(model.unit)
		q.readings=v.retained.map(i=>String(v.choices[i].ticks))
		q.conflicts=model.open.filter(t=>t.ref===q.stem&&(t.staff===q.staff||t.staff===q.original))
		q.flags=input.relations.signals.filter(t=>t.kind==='steag-ambiguu'&&t.stems.includes(q.stem)).map(t=>t.flags)
	}
	return trial
}
module.exports={review,project}
