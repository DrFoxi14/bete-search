'use strict'
const {index}=require('./cross-index')
const {beam}=require('./beam-record')
function advance(input,im,step){
	const {name,detect}=require('./beam-stages').describe(step)
	const ctx=index(input),{r}=ctx
	for(const c of detect(ctx,im)){
		const id=1+Math.max(-1,...r.beams.map(b=>b.id))
		const s=r.stems.find(s=>s.id===c.stem)
		const i=r.unexplained.findIndex(t=>t.id===c.stroke&&t.kind==='trăsătură'),t=r.unexplained[i]
		const before=structuredClone({stems:[s],records:[{key:'unexplained',i,t}]})
		r.beams.push({...beam(ctx.raw,id,c.line,[s.id]),edges:[c.edge],hook:true})
		s.alternatives.push({source:'grindă-ambiguă',beamCount:s.beamCount})
		s.beams.push(id)
		s.beamCount=s.beams.length
		t.touches.beams.push(id)
		r.links.beamStem.push({stemId:s.id,beamId:id,hypothesis:true,contact:c.contact})
		r.signals.push({kind:'grindă-ambiguă',stems:[s.id],heads:s.heads.slice(),beams:[id],proof:c,before,
			items:[{kind:t.kind,id:t.id}],hypothesis:true,note:'Ramură terminală liberă între tije. Durata rămâne deschisă.'})
		if(!c.existing)r.signals.push({kind:'punct-ambiguu',heads:[c.head],stems:[c.previous],dots:1,
			items:[{kind:'masă',id:c.dot}],readings:['fără punct','1 punct'],hypothesis:true})
	}
}
module.exports={advance}
if(require.main===module)require('./page-stage-cli').run('beam-dot-hooks',advance)
