'use strict'
const {candidates}=require('./pen-gap-staff')
const {resolve}=require('./score-system')
function project(base,trial,mode='gap'){
	const r=base.relations,heads=r.heads.slice(),stems=r.stems.slice(),headStem=r.links.headStem.slice()
	const unexplained=r.unexplained.slice()
	for(const q of trial.claims){
		const i=heads.findIndex(h=>h.id===q.head),j=stems.findIndex(s=>s.id===q.stem)
		const k=headStem.findIndex(t=>t.stemId===q.stem&&t.headId===q.head)
		const h=heads[i],s=stems[j]
		if(k<0||h?.staff!==q.original||s?.staff!==(mode==='entry'?q.staff:q.original)||s.heads.length!==1||s.heads[0]!==q.head)
			throw Error('Stale gap staff assignment')
		heads[i]={...h,staff:q.staff,pos:null,v:null,u:null,duration:null,hypothesis:true}
		if(mode==='gap')stems[j]={...s,staff:q.staff,u:null,vTop:null,vBottom:null,hypothesis:true}
		headStem[k]={...headStem[k],pos:null,v:null,hypothesis:true}
		for(const [id,t] of unexplained.entries()){
			if(t.class!=='linie-suplimentară'||t.ledgerHeads?.length!==1||t.ledgerHeads[0]!==q.head)continue
			unexplained[id]={...t,staves:[q.staff],measures:[],hypothesis:true}
		}
	}
	return {...base,relations:{...r,heads,stems,links:{...r.links,headStem},unexplained}}
}
function review(input,im){
	const trial={conditional:true,reconstructed:false,claims:candidates(input,im),
		assumptions:['gap-stem-points-to-head-staff','single-staff-event']}
	return readings(input,trial)
}
function readings(input,trial,mode='gap'){
	if(!trial.claims.length)return trial
	const model=resolve(project(input,trial,mode),true,true)
	for(const q of trial.claims){
		const v=model.vars.find(t=>t.kind==='stem'&&t.ref===q.stem)
		q.duration=null
		q.position=null
		q.unit=String(model.unit)
		q.readings=v.retained.map(i=>{
			const c=v.choices[i]
			return {ticks:String(c.ticks),dots:c.d,beams:c.count,flags:c.flag}
		})
		q.conflicts=model.open.filter(t=>t.ref===q.stem&&(t.staff===q.staff||t.staff===v.staff))
	}
	return trial
}
function rowEntry(input,im){
	return readings(input,{conditional:true,reconstructed:false,claims:require('./pen-row-entry').candidates(input,im),
		assumptions:['detached-head-belongs-to-entered-staff','single-staff-event']},'entry')
}
function beamOwner(input,im){
	return readings(input,{conditional:true,reconstructed:false,claims:require('./pen-beam-owner').candidates(input,im),
		assumptions:['beam-endpoints-belong-to-notes','ledger-arms-face-peer-staff','single-staff-head-group']},'beam')
}
function gapContact(input,im){
	return readings(input,{conditional:true,reconstructed:false,claims:require('./pen-gap-contact').candidates(input,im),
		assumptions:['complete-row-crossings','gap-stem-points-to-head-staff','single-staff-event']})
}
module.exports={review,project,rowEntry,beamOwner,gapContact}
