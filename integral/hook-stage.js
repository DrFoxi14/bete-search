'use strict'
const {index}=require('./cross-index')
const {hooks}=require('./beam-hook')
function advance(input,im,step){
	const pair=step==='pair'
	const ctx=index(input)
	const {r,raw}=ctx
	const changes=(pair?require('./beam-pair').pairs:hooks)(ctx,im)
	for(const c of changes){
		const members=c.stems||[c.stem]
		const stems=r.stems.filter(t=>members.includes(t.id)),heads=r.heads.filter(h=>stems.some(s=>s.heads.includes(h.id)))
		c.previous=structuredClone({stems,heads})
		const id=1+Math.max(...r.beams.map(t=>t.id))
		r.beams.push({id,lineId:c.line,lineIds:[c.line],stems:members,hypothesis:true,...raw.get(c.line).seg})
		for(const s of stems){
			r.links.beamStem.push({stemId:s.id,beamId:id,hypothesis:true})
			s.beams.push(id)
			s.beamCount=s.beams.length
			s.hypothesis=true
		}
		for(const h of heads)h.duration=null
		if(c.ambiguous)r.signals.push({kind:'grindă-ambiguă',stems:members,beams:[c.parent,id],
			note:'Traseele grinzii principale compuse nu formează un drum unic fără ramificații.'})
		c.beam=id
	}
	return changes
}
module.exports={advance}
if(require.main===module)require('./page-stage-cli').run('hook',advance)
