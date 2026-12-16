'use strict'
const {index}=require('./cross-index')
const {rejoin}=require('./beam-rejoin')
function advance(input,im){
	const ctx=index(input)
	const {r}=ctx
	const changes=rejoin(ctx,im)
	for(const c of changes){
		const b=r.beams.find(t=>t.id===c.beam)
		const group=r.beamGroups.find(ids=>ids.includes(b.stems[0]))
		const links=[{beam:b.id,stems:[c.stem]},...c.extensions]
		const stems=r.stems.filter(s=>links.some(t=>t.stems.includes(s.id)))
		const heads=r.heads.filter(h=>stems.some(s=>s.heads.includes(h.id)))
		const beams=r.beams.filter(t=>links.some(a=>a.beam===t.id))
		c.previous=structuredClone({stems,heads,beams})
		group.push(c.stem)
		group.sort((a,b)=>a-b)
		for(const t of links){
			const bar=beams.find(v=>v.id===t.beam)
			if(t.line!==undefined)Object.assign(bar,ctx.raw.get(t.line).seg,{lineId:t.line,lineIds:[t.line]})
			bar.hypothesis=true
			bar.stems.push(...t.stems)
			bar.stems.sort((a,b)=>a-b)
			for(const stemId of t.stems){
				stems.find(s=>s.id===stemId).beams.push(t.beam)
				r.links.beamStem.push({stemId,beamId:t.beam,hypothesis:true})
			}
		}
		for(const s of stems){
			s.alternatives=[...(s.alternatives||[]),{beamCount:s.beamCount,source:'prior incidence'}]
			s.beamCount=s.beams.length
			s.hypothesis=true
		}
		for(const h of heads)h.duration=null
	}
	return changes
}
module.exports={advance}
if(require.main===module)require('./page-stage-cli').run('rejoin',advance)
