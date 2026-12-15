'use strict'
const fs=require('fs')
const {pages}=require('../data/muscima-pp/splits.json').waves.v1
const {decodeGray}=require('../tools/muscima/png')
const {index}=require('./cross-index')
const {spans,embedded}=require('./beam-span')
const split=process.argv.includes('--levels')
const dir='data/int-results/integral-'+(split?'levels':'span')
fs.mkdirSync(dir,{recursive:true})
function beam(raw,id,line,stems){
	const {seg,thickness}=raw.get(line)
	return {id,lineId:line,lineIds:[line],stems:[...stems],hypothesis:true,...seg,thickness}
}
function release({r,g,edges,rows},changes){
	const live=new Set([...r.stems,...r.barlines,...r.beams].flatMap(t=>t.lineIds))
	const known=new Set(r.unexplained.flatMap(u=>u.edges||[]))
	let id=Math.max(-1,...r.unexplained.map(u=>u.id),...g.edges.map(e=>e.id),...r.beams.flatMap(b=>b.strokes||[]))
	for(const c of changes){
		c.released=[]
		for(const line of c.previous.lineIds){
			if(live.has(line)||rows.has(line))continue
			const es=edges.get(line).filter(e=>!known.has(e.id)&&!e.lineIds.some(i=>live.has(i)||rows.has(i)))
			if(!es.length)continue
			const pts=es.flatMap(e=>e.points),xs=pts.map(p=>p[0]),ys=pts.map(p=>p[1])
			if(!pts.length)continue
			const box=[Math.min(...xs),Math.min(...ys),Math.max(...xs),Math.max(...ys)]
			const u={id:++id,kind:'trăsătură',lineIds:[line],edges:es.map(e=>e.id),box,staves:[],measures:[],
				touches:{heads:[],stems:[],beams:[],barlines:[],rows:[],strokes:[],masses:[]},stemContacts:[],priorBeam:c.beam}
			for(const e of es)known.add(e.id)
			r.unexplained.push(u)
			c.released.push(u.id)
		}
	}
}
for(const page of pages){
	const base='data/int-results/integral-'+(split?'terminal':'pair')+'/'+page
	const input=JSON.parse(fs.readFileSync(base+'.json','utf8')),ctx=index(input),{r,raw}=ctx
	const im=decodeGray('data/muscima-pp/images/'+page+'.png')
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
	fs.copyFileSync(base+'.meta.json',dir+'/'+page+'.meta.json')
	fs.writeFileSync(dir+'/'+page+'.json',JSON.stringify(input))
	fs.writeFileSync(dir+'/'+page+'.changes.json',JSON.stringify(changes))
}
