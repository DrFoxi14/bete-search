'use strict'
const {beam}=require('./beam-record')
const {index}=require('./cross-index')
function advance(input,im,step){
	const {name,detect}=require('./beam-stages').describe(step)
	const ctx=index(input),{r}=ctx
	for(const proof of detect(ctx,im)){
		const stems=r.stems.filter(s=>proof.members.includes(s.id))
		const heads=r.heads.filter(h=>stems.some(s=>s.heads.includes(h.id)))
		const record=r.unexplained.find(t=>t.kind==='trăsătură'&&t.id===proof.record)
		const before=structuredClone({stems,heads,record})
		const id=1+Math.max(-1,...r.beams.map(t=>t.id))
		r.beams.push({...beam(ctx.raw,id,proof.line,proof.members),edges:proof.edges})
		r.beamGroups.push([...proof.members])
		for(const s of stems){
			s.beams.push(id)
			s.hypothesis=true
			s.alternatives=[...(s.alternatives||[]),{beamCount:s.beamCount,source:'lectura fără grindă'}]
			s.beamCount=1
			const contact=s.id===proof.detached?'detached':'joint'
			r.links.beamStem.push({stemId:s.id,beamId:id,hypothesis:true,contact})
		}
		for(const h of heads){
			h.duration=null
			h.hypothesis=true
		}
		record.touches.beams.push(id)
		r.signals.push({kind:'grindă-ambiguă',heads:heads.map(h=>h.id),stems:proof.members,beams:[id],
			proof,before,hypothesis:true,reservedLines:[proof.line],
			note:proof.detached!=null?'Grindă sau steag. Contactul terminal lipsește. Durata rămâne deschisă.':
				'Circuit comun între tijă, grindă și rând. Funcția muzicală și durata rămân deschise.'})
	}
}
module.exports={advance}
if(require.main===module)require('./page-stage-cli').run('beam-corner',advance)
