'use strict'
// Project the alternative already witnessed by the system boundary detector.
// Keep the original beam. Its single take variable couples all its stem ends.
function review({relations:r}){
	const claims=[]
	for(const t of r.staffSignals||[]){
		if(t.kind!=='limită-candidată'||!t.hypothesis)continue
		const bar=r.barlines.find(b=>b.id===t.barline)
		if(!bar?.hypothesis||!bar.proof||!bar.lineIds?.includes(bar.proof.line))continue
		for(const id of t.competingBeams||[]){
			const b=r.beams.find(b=>b.id===id)
			if(!bar.proof.claims?.includes(id)||!b?.lineIds?.includes(bar.proof.line)||!b.stems.length)continue
			const members=r.stems.filter(s=>s.beams.includes(id))
			const links=r.links.beamStem.filter(q=>q.beamId===id)
			if(members.length!==b.stems.length||links.length!==members.length)continue
			if(!members.every(s=>b.stems.includes(s.id)&&links.some(q=>q.stemId===s.id)))continue
			const exclusive=members.filter(s=>s.beams.length===1).map(s=>s.id)
			if(exclusive.length)claims.push({beam:id,bar:bar.id,line:bar.proof.line,stems:members.map(s=>s.id),exclusive})
		}
	}
	return {conditional:true,reconstructed:false,claims}
}
function project(input,trial){
	if(!trial.claims.length)return input
	const r=input.relations,source='pen-boundary-beam'
	const ids=new Set(trial.claims.flatMap(q=>q.exclusive))
	const stems=r.stems.map(s=>ids.has(s.id)?{...s,alternatives:[...(s.alternatives||[]),{source,beamCount:0}]}:s)
	const signals=r.signals.concat(trial.claims.map(proof=>({kind:'grindă-ambiguă',source,proof,stems:proof.stems,beams:[proof.beam],hypothesis:true})))
	return {...input,relations:{...r,stems,signals}}
}
module.exports={review,project}
