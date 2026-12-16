'use strict'
const {index}=require('./cross-index')
const {cuts}=require('./beam-mass-cut')
const {beam,release}=require('./beam-record')
function advance(input,im){
	const ctx=index(input),{r,raw}=ctx
	const changes=cuts(ctx,im)
	let id=1+Math.max(-1,...r.beams.map(t=>t.id))
	const retired=[]
	for(const c of changes){
		const bars=r.beams.filter(b=>c.prior.includes(b.id))
		const group=r.beamGroups.find(t=>t.includes(c.parts[0].stems[0]))
		const stems=r.stems.filter(s=>group.includes(s.id))
		const heads=r.heads.filter(h=>h.stems.some(i=>group.includes(i)))
		const links=r.links.beamStem.filter(t=>c.prior.includes(t.beamId))
		c.before=structuredClone({bars,group,stems,heads,links})
		retired.push(...bars.map(previous=>({beam:previous.id,previous})))
		r.beams=r.beams.filter(b=>!bars.includes(b))
		r.links.beamStem=r.links.beamStem.filter(t=>!links.includes(t))
		r.beamGroups.splice(r.beamGroups.indexOf(group),1,...c.parts.map(t=>t.stems))
		for(const s of stems){
			s.beams=[]
			s.hypothesis=true
		}
		for(const part of c.parts)for(const track of [part,part.secondary].filter(Boolean)){
			track.id=id++
			r.beams.push({...beam(raw,track.id,track.line,track.stems),massIds:track.masses})
			for(const stemId of track.stems){
				r.stems.find(s=>s.id===stemId).beams.push(track.id)
				r.links.beamStem.push({stemId,beamId:track.id,hypothesis:true})
			}
		}
		c.before.touches=[]
		const tracks=c.parts.flatMap(p=>[p,p.secondary].filter(Boolean))
		for(const u of r.unexplained){
			const old=u.touches?.beams
			if(!old)continue
			const live=tracks.filter(t=>u.kind==='masă'&&t.masses.includes(u.id))
			if(!live.length&&!old.some(i=>c.prior.includes(i)))continue
			c.before.touches.push({id:u.id,kind:u.kind,beams:old})
			u.touches.beams=[...old.filter(i=>!c.prior.includes(i)),...live.map(t=>t.id)]
		}
		for(const h of heads)h.duration=null
	}
	release(ctx,retired)
	for(const c of changes)c.released=retired.filter(t=>c.prior.includes(t.beam)).flatMap(t=>t.released)
	return changes
}
module.exports={advance}
if(require.main===module)require('./page-stage-cli').run('mass-cut',advance)
