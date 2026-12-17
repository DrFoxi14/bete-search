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
			prior:{beam:prior,stems:removed}})
	}
	return {...base,relations:{...r,beams,stems,signals,beamGroups,links:{...r.links,beamStem}}}
}
function review(input,im){
	return {conditional:true,reconstructed:false,claims:candidates(input,im)}
}
module.exports={review,project}
