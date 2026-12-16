'use strict'
const {index}=require('./cross-index')
const {beam}=require('./beam-record')
function advance(input,im,step){
	const {name,detect}=require('./beam-stages').describe(step)
	const ctx=index(input),{r}=ctx
	for(const c of detect(ctx,im)){
		const id=1+Math.max(-1,...r.beams.map(b=>b.id))
		const stems=r.stems.filter(s=>c.stems.includes(s.id))
		const heads=r.heads.filter(h=>stems.some(s=>s.heads.includes(h.id)))
		const before=structuredClone({stems,heads})
		r.beams.push({...beam(ctx.raw,id,c.line,c.stems),edges:c.tracks[0]})
		r.beamGroups.push(c.stems.slice())
		for(const s of stems){
			s.alternatives.push({source:'grindă-ambiguă',beamCount:s.beamCount})
			s.beams.push(id)
			s.beamCount=1
			s.hypothesis=true
			r.links.beamStem.push({stemId:s.id,beamId:id,hypothesis:true,contact:s.id===c.other?c.joint.contact:'joint'})
		}
		for(const h of heads){
			h.duration=null
			h.hypothesis=true
		}
		r.signals.push({kind:'grindă-ambiguă',heads:heads.map(h=>h.id),stems:c.stems,beams:[id],proof:c,before,hypothesis:true,
			note:c.joint.contact==='mass'?'Tija intră în masa terminală a grinzii. Capul și sensul rămân deschise.':'Un cap propus coincide cu trecerea grinzii. Sensul tijei și identitatea capului rămân în conflict.'})
	}
}
module.exports={advance}
if(require.main===module)require('./page-stage-cli').run('beam-open-chain',advance)
