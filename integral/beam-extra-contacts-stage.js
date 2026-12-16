'use strict'
const {index}=require('./cross-index')
function advance(input,im,step){
	const {name,detect}=require('./beam-stages').describe(step)
	const ctx=index(input),{r}=ctx
	for(const c of detect(ctx,im)){
		const bar=r.beams.find(b=>b.id===c.beam)
		const stems=r.stems.filter(s=>c.added.includes(s.id))
		const before=structuredClone({bar,stems})
		bar.hypothesis=true
		for(const s of stems){
			bar.stems.push(s.id)
			s.beams.push(bar.id)
			s.hypothesis=true
			const contact=c.masses.some(t=>t.stem===s.id)?'mass':'joint'
			r.links.beamStem.push({stemId:s.id,beamId:bar.id,hypothesis:true,contact})
		}
		r.signals.push({kind:'grindă-ambiguă',heads:stems.flatMap(s=>s.heads),stems:c.stems,beams:[c.base,c.beam],proof:c,before,
			hypothesis:true,note:'Contacte suplimentare pe traseul grinzii. Durata și alternativele anterioare rămân deschise.'})
	}
}
module.exports={advance}
if(require.main===module)require('./page-stage-cli').run('beam-extra-contacts',advance)
