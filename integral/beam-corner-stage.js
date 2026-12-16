'use strict'
const fs=require('fs')
const {beam}=require('./beam-record')
const {pages}=require('../data/muscima-pp/splits.json').waves.v1
const {decodeGray}=require('../tools/muscima/png')
const {index}=require('./cross-index')
const {prior,name,detect}=require('./beam-stages').select('beam-corner')
const root='data/int-results/integral-',dir=root+name
fs.mkdirSync(dir,{recursive:true})
for(const page of pages){
	const base=root+prior+'/'+page
	const input=JSON.parse(fs.readFileSync(base+'.json','utf8')),ctx=index(input),{r}=ctx
	const im=decodeGray('data/muscima-pp/images/'+page+'.png')
	for(const proof of detect(ctx,im)){
		const stems=r.stems.filter(s=>proof.members.includes(s.id))
		const heads=r.heads.filter(h=>stems.some(s=>s.heads.includes(h.id)))
		const record=r.unexplained.find(t=>t.kind==='trăsătură'&&t.id===proof.record)
		const before=structuredClone({stems,heads,record})
		const id=1+Math.max(-1,...r.beams.map(t=>t.id))
		r.beams.push({...beam(ctx.raw,id,proof.line,proof.members),edges:proof.edges})
		r.beamGroups.push([...proof.members])
		for(const s of stems){
			s.beams.push(id)
			s.hypothesis=true
			s.alternatives=[...(s.alternatives||[]),{beamCount:s.beamCount,source:'lectura fără grindă'}]
			s.beamCount=1
			const contact=s.id===proof.detached?'detached':'joint'
			r.links.beamStem.push({stemId:s.id,beamId:id,hypothesis:true,contact})
		}
		for(const h of heads){
			h.duration=null
			h.hypothesis=true
		}
		record.touches.beams.push(id)
		r.signals.push({kind:'grindă-ambiguă',heads:heads.map(h=>h.id),stems:proof.members,beams:[id],
			proof,before,hypothesis:true,reservedLines:[proof.line],
			note:proof.detached!=null?'Grindă sau steag. Contactul terminal lipsește. Durata rămâne deschisă.':
				'Circuit comun între tijă, grindă și rând. Funcția muzicală și durata rămân deschise.'})
	}
	fs.copyFileSync(base+'.meta.json',dir+'/'+page+'.meta.json')
	fs.writeFileSync(dir+'/'+page+'.json',JSON.stringify(input))
}
