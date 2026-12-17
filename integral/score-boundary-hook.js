'use strict'
const {candidates}=require('./pen-boundary-hook')
function project(base,trial){
	if(!trial.claims.length)return base
	const r=base.relations,beams=r.beams.slice(),stems=r.stems.slice(),signals=r.signals.slice()
	let beamGroups=r.beamGroups,beamStem=r.links.beamStem
	for(const q of trial.claims){
		const i=beams.findIndex(b=>b.id===q.beam),prior=beams[i]
		const primitive=base.res.lines.find(l=>l.id===q.line)
		if(!prior?.lineIds.includes(q.line)||!prior.stems.includes(q.stem))throw Error('Stale boundary hook')
		beams[i]={id:q.beam,kind:'linie',lineId:q.line,lineIds:[q.line],massIds:[],stems:[q.stem],
			strokes:[],...primitive.seg,hypothesis:true,source:'pen-boundary-hook'}
		// In the split reading the spur and its parent are distinct contacts.
		// Retain the previous count in the duration domain, with its source.
		const k=stems.findIndex(s=>s.id===q.stem),owner=stems[k]
		const contacts=new Set(beamStem.filter(t=>t.stemId===q.stem).map(t=>t.beamId))
		if(!contacts.has(q.beam)||!contacts.has(q.parent)||q.beam===q.parent||contacts.size!==owner.beams.length||
			!owner.beams.every(id=>contacts.has(id)&&beams.some(b=>b.id===id&&b.stems.includes(q.stem))))
			throw Error('Inconsistent partial beam contacts')
		if(owner.beamCount!==contacts.size){
			const alternatives=(owner.alternatives||[]).filter(a=>a.source==='steag'||a.beamCount!==contacts.size)
			alternatives.push({source:'before-boundary-split',beamCount:owner.beamCount})
			stems[k]={...owner,beamCount:contacts.size,alternatives,hypothesis:true}
		}
		const removed=[]
		for(const id of q.exclusive){
			const j=stems.findIndex(s=>s.id===id),s=stems[j]
			if(s.beams.length!==1||s.beams[0]!==q.beam)throw Error('Shared shaft in boundary release')
			removed.push(s)
			stems[j]={...s,beams:[],beamCount:0,alternatives:(s.alternatives||[]).filter(t=>t.source==='steag'),hypothesis:true}
		}
		beamStem=beamStem.filter(t=>t.beamId!==q.beam||t.stemId===q.stem)
		beamGroups=beamGroups.map(ids=>ids.filter(id=>!q.exclusive.includes(id))).filter(ids=>ids.length)
		signals.push({kind:'grindă-ambiguă',source:'pen-boundary-hook',hypothesis:true,proof:q,stems:prior.stems,
			prior:{beam:prior,owner,stems:removed}})
	}
	return {...base,relations:{...r,beams,stems,signals,beamGroups,links:{...r.links,beamStem}}}
}
function review(input,im){
	return {conditional:true,reconstructed:false,claims:candidates(input,im)}
}
module.exports={review,project}
