'use strict'
const fs=require('fs')
const {pages}=require('../data/muscima-pp/splits.json').waves.v1
const {decodeGray}=require('../tools/muscima/png')
const {index}=require('./cross-index')
const {beam}=require('./beam-record')
const {prior,name,detect}=require('./beam-stages').select('beam-chord-axis')
const root='data/int-results/integral-',dir=root+name
fs.mkdirSync(dir,{recursive:true})
for(const page of pages){
	const base=root+prior+'/'+page
	const input=JSON.parse(fs.readFileSync(base+'.json','utf8')),ctx=index(input),{r}=ctx
	const im=decodeGray('data/muscima-pp/images/'+page+'.png')
	for(const proof of detect(ctx,im)){
		const {stems,tail,line,shared,edges,records}=proof
		const sites=stems.map(i=>r.stems.find(s=>s.id===i))
		const heads=r.heads.filter(h=>sites.some(s=>s.heads.includes(h.id)))
		const index=r.stems.findIndex(s=>s.id===tail),part=r.stems[index]
		const signal=r.signals.findIndex(t=>t.kind==='punte-deschisă'&&t.stems.includes(tail))
		const touched=r.unexplained.filter(t=>records.includes(t.id)&&t.kind==='trăsătură'||t.touches.stems.includes(tail))
		const before=structuredClone({sites,heads,records:touched,index,part,signal,warning:r.signals[signal],links:r.links.headStem})
		r.stems.splice(index,1)
		r.signals.splice(signal,1)
		const [lead]=sites
		lead.headPoint=lead.freePoint
		lead.freePoint=part.freePoint
		;[lead.x1,lead.y1]=lead.headPoint
		;[lead.x2,lead.y2]=lead.freePoint
		for(const k of ['dir','u','vTop','vBottom','length'])delete lead[k]
		heads.find(h=>h.id===shared).stems=[lead.id]
		r.links.headStem=r.links.headStem.filter(t=>t.stemId!==tail).map(t=>t.stemId===lead.id?
			{headId:t.headId,stemId:lead.id,hypothesis:true,contact:'mass'}:t)
		const id=1+Math.max(-1,...r.beams.map(t=>t.id))
		r.beams.push({...beam(ctx.raw,id,line,stems),edges,strokes:records})
		r.beamGroups.push([...stems])
		for(const t of touched){
			t.touches.stems=t.touches.stems.map(i=>i===tail?lead.id:i)
			for(const c of t.stemContacts||[])if(c.stem===tail)c.stem=lead.id
			if(t.kind==='trăsătură'&&records.includes(t.id))t.touches.beams.push(id)
		}
		for(const s of sites){
			s.alternatives=[...(s.alternatives||[]),{beamCount:s.beamCount,source:'tijă comună'}]
			s.beams.push(id)
			s.beamCount=1
			s.hypothesis=true
			r.links.beamStem.push({stemId:s.id,beamId:id,hypothesis:true})
		}
		const active=heads
		for(const h of active){
			h.duration=null
			h.hypothesis=true
		}
		r.signals.push({kind:'grindă-ambiguă',source:name,stems,heads:active.map(h=>h.id),beams:[id],proof,before,hypothesis:true,
			note:'Drum prin masele acordului până la puntea comună. Lectura cu două tije rămâne în arhivă.'})
	}
	fs.copyFileSync(base+'.meta.json',dir+'/'+page+'.meta.json')
	fs.writeFileSync(dir+'/'+page+'.json',JSON.stringify(input))
}
