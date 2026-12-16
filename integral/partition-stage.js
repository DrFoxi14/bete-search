'use strict'
const {partition,nested}=require('./beam-partition')
const {pockets}=require('./beam-pocket')
const {index}=require('./cross-index')
function advance(input,im,step){
	const circuit=step==='circuit'
	const loop=step==='staff-loop'
	const ctx=index(input)
	const {r,raw}=ctx
	const changes=loop?[]:circuit?require('./beam-circuit').separate(ctx,im):[...partition(ctx,im),...nested(ctx,im)]
	for(const c of changes){
		if(c.parts){
			const b=r.beams.find(t=>t.id===c.parent)
			c.children=[b.id,1+Math.max(...r.beams.map(t=>t.id))]
			const bars=c.parts.map(({line,stems},i)=>({id:c.children[i],lineId:line,lineIds:[line],stems,hypothesis:true,...raw.get(line).seg}))
			r.beams[r.beams.indexOf(b)]=bars[0]
			r.beams.push(bars[1])
			r.links.beamStem=r.links.beamStem.filter(t=>t.beamId!==b.id)
			for(const s of r.stems.filter(s=>b.stems.includes(s.id))){
				const childIds=bars.filter(t=>t.stems.includes(s.id)).map(t=>t.id)
				s.beams=s.beams.flatMap(i=>i===b.id?childIds:[i])
				for(const beamId of childIds)r.links.beamStem.push({stemId:s.id,beamId,hypothesis:true})
			}
		}else{
			for(const s of r.stems.filter(s=>c.stems.includes(s.id))){
				s.alternatives=[...(s.alternatives||[]),{beamCount:s.beamCount,source:'prior incidence'}]
				s.beamCount=s.beams.length
			}
		}
	}
	const proposals=loop?require('./staff-loop').loops(ctx,im):circuit?[]:pockets(ctx,im,changes)
	for(const pocket of proposals){
		const {head:h,stem}=pocket
		const mentions=t=>t.heads?.includes(h.id)
		const signals=r.signals.filter(mentions)
		if(!signals.length||!signals.every(t=>t.kind==='contradicție-umplere'&&t.heads.length===1))continue
		const links=r.links.headStem.filter(t=>t.headId===h.id)
		if(links.length!==1||links[0].stemId!==stem)continue
		const s=r.stems.find(t=>t.id===stem)
		s.heads=s.heads.filter(i=>i!==h.id)
		r.heads=r.heads.filter(t=>t!==h)
		r.links.headStem=r.links.headStem.filter(t=>t.headId!==h.id)
		r.signals=r.signals.filter(t=>!mentions(t))
		for(const u of r.unexplained)if(u.touches?.heads?.includes(h.id)){
			u.touches.heads=u.touches.heads.filter(i=>i!==h.id)
			u.touches.retiredHeads=[...(u.touches.retiredHeads||[]),h.id]
		}
		changes.push({pocket,signals,links})
	}
	return changes
}
module.exports={advance}
if(require.main===module)require('./page-stage-cli').run('partition',advance)
