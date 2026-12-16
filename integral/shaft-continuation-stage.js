'use strict'
const {index}=require('./cross-index')
const {withdraw}=require('./withdraw-bar')
function advance(input,im,step){
	const {name,detect}=require('./beam-stages').describe(step)
	const ctx=index(input),{r}=ctx
	for(const proof of detect(ctx,im)){
		const s=r.stems.find(t=>t.id===proof.stem)
		const before=withdraw(r,proof,s.id)
		before.stem=structuredClone(s)
		before.columns=[...r.columns.entries()].filter(([,t])=>proof.columns.includes(t.id))
		r.columns=r.columns.filter(t=>!proof.columns.includes(t.id))
		// x1..y2 describe the original segment. A chord between the
		// outer endpoints would discard the bend at the shared joint.
		s.lineIds.push(proof.line)
		s.hypothesis=true
		s.continuation={edges:proof.edges,start:proof.start,joint:proof.joint,head:null}
		r.signals.push({kind:'bară-sau-tijă',stems:[s.id],heads:[],proof,before,hypothesis:true,
			note:'Traseu continuu prin portativ. Capul lipsește din componentă. Puntea și limitele măsurilor rămân deschise.'})
	}
}
module.exports={advance}
if(require.main===module)require('./page-stage-cli').run('shaft-continuation',advance)
