'use strict'
// Compare two full replays with identical timing and identical choices
// elsewhere. The conditional flag trial does not remove the beam trial.
function flagReading(r,m,v,trials){
	if(trials.length!==2||trials.some(t=>!t.result.unique))return
	const [a,b]=trials.map(t=>t.review)
	if(a.index!==b.index||a.event.id!==b.event.id||a.ticks!==b.ticks||a.event.onset!==b.event.onset||
		a.event.ticks!==b.event.ticks)return
	const variable=m.vars[a.event.id]
	if(variable.kind!=='stem')return
	const side=v.sides[a.index]
	const [x,y]=[a,b].map(t=>side.options[t.option])
	if(side.ids.some((id,j)=>id!==a.event.id&&x.picks[j]!==y.picks[j]))return
	const choices=[a,b].map(t=>variable.choices[t.event.pick])
	const chosen=choices.findIndex(t=>t.flag&&!t.count&&!t.revise?.length)
	if(chosen<0)return
	const flag=choices[chosen],beam=choices[1-chosen]
	if(beam.count!==flag.flag||beam.unlinked!==beam.count||beam.flag||beam.d!==flag.d||
		beam.hollow!==flag.hollow||beam.revise?.length)return
	const stem=r.stems.find(s=>s.id===variable.ref)
	if(!stem||stem.beams.length||stem.beamCount||stem.heads.length!==1)return
	const proofs=r.signals.filter(t=>t.source==='pen-flag-shared-row'&&t.kind==='steag-ambiguu'&&
		t.flags===flag.flag&&t.proof?.stem===stem.id&&t.proof.head===stem.heads[0]&&t.proof.edges.length&&t.proof.strokes.length)
	if(proofs.length!==1)return
	const trial=trials[chosen]
	return {...trial,assumptions:[...trial.assumptions,'shared-row-flag-without-unlinked-beam'],
		flagProof:proofs[0].proof,control:trials[1-chosen]}
}
module.exports={flagReading}
