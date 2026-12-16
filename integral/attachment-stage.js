'use strict'
const {index}=require('./cross-index')
const {attachments}=require('./beam-attachment')
function advance(input,im){
	const ctx=index(input),{r}=ctx
	const changes=attachments(ctx,im)
	for(const c of changes){
		const s=r.stems.find(t=>t.id===c.stem),b=r.beams.find(t=>t.id===c.beam)
		const group=r.beamGroups.find(t=>t.includes(b.stems[0]))
		const heads=r.heads.filter(h=>h.stems.some(i=>i===s.id||group.includes(i)))
		c.before=structuredClone({stem:s,beam:b,group,heads})
		if(s.alternatives?.some(a=>a.beamCount!==undefined)){
			s.alternatives=s.alternatives.filter(a=>a.beamCount!==1||a.source==='steag')
			s.alternatives.push({source:'prior incidence',beamCount:s.beamCount})
		}
		s.beamCount=1
		s.beams.push(b.id)
		s.hypothesis=true
		b.stems.push(s.id)
		b.hypothesis=true
		group.push(s.id)
		r.links.beamStem.push({stemId:s.id,beamId:b.id,hypothesis:true})
		for(const h of heads)h.duration=null
	}
	return changes
}
module.exports={advance}
if(require.main===module)require('./page-stage-cli').run('attachment',advance)
