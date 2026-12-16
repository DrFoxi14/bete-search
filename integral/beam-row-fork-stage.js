'use strict'
const {index}=require('./cross-index')
function advance(input,im,step){
	const {name,detect}=require('./beam-stages').describe(step)
	const ctx=index(input),{r}=ctx
	for(const c of detect(ctx,im)){
		const stems=c.members.map(i=>r.stems.find(s=>s.id===i))
		const records=c.records.map(i=>r.unexplained.find(t=>t.kind==='trăsătură'&&t.id===i))
		const heads=r.heads.filter(h=>h.stems.some(i=>c.members.includes(i)))
		const before=structuredClone({stems,records,heads})
		const id=1+Math.max(-1,...r.beams.map(t=>t.id))
		const bar=require('./beam-record').beam(ctx.raw,id,c.line,c.members)
		Object.assign(bar,{lineIds:[c.line,c.extra],edges:c.track,open:true})
		r.beams.push(bar)
		for(const [i,s] of stems.entries()){
			s.beams.push(id)
			s.beamCount=s.beams.length
			s.hypothesis=true
			r.links.beamStem.push({stemId:s.id,beamId:id,hypothesis:true,contact:c.contact[i]})
		}
		for(const h of heads){h.duration=null;h.hypothesis=true}
		for(const t of records)t.touches.beams.push(id)
		r.signals.push({kind:'grindă-ambiguă',stems:c.members,beams:[id],hypothesis:true,proof:c,before,
			items:records.map(t=>({kind:t.kind,id:t.id})),reservedLines:bar.lineIds,
			note:'Traseu comun cu portativul. Un capăt este separat, celălalt trece prin rândul portativului. Numărul de grinzi este condiționat de această asociere.'})
	}
}
module.exports={advance}
if(require.main===module)require('./page-stage-cli').run('beam-row-fork',advance)
