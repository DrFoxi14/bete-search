'use strict'
const {index}=require('./cross-index')
const {spans,embedded}=require('./beam-span')
const {beam,release}=require('./beam-record')
function advance(input,im,step){
	const split=step==='levels'
	const ctx=index(input),{r,raw}=ctx
	const changes=split?require('./beam-levels').levels(ctx,im):[...spans(ctx,im),...embedded(ctx,im)]
	for(const c of changes){
		const b=r.beams.find(t=>t.id===c.beam)
		c.previous=structuredClone(b)
		if(!c.tracks){
			r.beams[r.beams.indexOf(b)]=beam(raw,b.id,c.line,b.stems)
			continue
		}
		const stems=r.stems.filter(s=>b.stems.includes(s.id))
		const heads=r.heads.filter(h=>stems.some(s=>s.heads.includes(h.id)))
		const group=r.beamGroups.find(t=>t.includes(c.stems[0]))
		c.before=structuredClone({stems,heads,group,links:r.links.beamStem.filter(t=>t.beamId===b.id)})
		if(split){
			const child=1+Math.max(...r.beams.map(t=>t.id))
			c.children=[b.id,child]
			const bars=c.tracks.map((lines,i)=>({...beam(raw,c.children[i],lines[0],i?c.stems:b.stems),lineIds:lines}))
			r.beams[r.beams.indexOf(b)]=bars[0]
			r.beams.push(bars[1])
			for(const s of stems)if(c.stems.includes(s.id)){
				s.beams.push(child)
				s.hypothesis=true
				r.links.beamStem.push({stemId:s.id,beamId:child,hypothesis:true})
			}
			for(const h of heads)h.duration=null
			continue
		}
		group.splice(0,group.length,...group.filter(i=>c.stems.includes(i)))
		c.children=[b.id,1+Math.max(...r.beams.map(t=>t.id))]
		const bars=c.tracks.map((line,i)=>beam(raw,c.children[i],line,c.stems))
		r.beams[r.beams.indexOf(b)]=bars[0]
		r.beams.push(bars[1])
		r.links.beamStem=r.links.beamStem.filter(t=>t.beamId!==b.id)
		for(const s of stems){
			if(c.detached.includes(s.id)){
				s.alternatives=[...(s.alternatives||[]),{source:'prior incidence',beamCount:s.beamCount}]
				s.beamCount=0
				s.beams=[]
				r.signals.push({kind:'grindă-ambiguă',stems:[s.id],note:'Extensie discontinuă comună cu alte tije.'})
			}else{
				s.beams=[...c.children]
				for(const beamId of s.beams)r.links.beamStem.push({stemId:s.id,beamId,hypothesis:true})
			}
			s.hypothesis=true
		}
		for(const h of heads)h.duration=null
	}
	release(ctx,changes)
	return changes
}
module.exports={advance}
if(require.main===module)require('./page-stage-cli').run('span',advance)
