'use strict'
const {index}=require('./cross-index')
const {beam}=require('./beam-record')
function advance(input,im,step){
	const {name,detect}=require('./beam-stages').describe(step)
	const ctx=index(input),{r}=ctx
	for(const p of detect(ctx,im)){
		const s=r.stems.find(s=>s.id===p.stem),id=1+Math.max(...r.beams.map(b=>b.id))
		const heads=r.heads.filter(h=>s.heads.includes(h.id))
		const records=r.unexplained.filter(u=>u.kind==='trăsătură'&&p.records.includes(u.id))
		const before=structuredClone({stem:s,heads,records})
		r.beams.push({...beam(ctx.raw,id,p.line,[s.id]),edges:p.body,strokes:p.records})
		r.links.beamStem.push({stemId:s.id,beamId:id,hypothesis:true,contact:'joint'})
		s.beams.push(id)
		s.beamCount=s.beams.length
		s.hypothesis=true
		for(const h of heads)Object.assign(h,{duration:null,hypothesis:true})
		for(const u of records)u.touches.beams.push(id)
		r.signals.push({kind:'grindă-ambiguă',heads:[...s.heads],stems:[s.id],beams:[id],
			hypothesis:true,proof:p,before,reservedLines:[p.line],
			note:'Ramură terminală pe rândul portativului. Numărul de grinzi și durata rămân condiționate de lectura grupului.'})
	}
}
module.exports={advance}
if(require.main===module)require('./page-stage-cli').run('row-beam-hooks',advance)
