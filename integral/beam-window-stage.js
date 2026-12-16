'use strict'
const fs=require('fs')
const {pages}=require('../data/muscima-pp/splits.json').waves.v1
const {decodeGray}=require('../tools/muscima/png')
const {index}=require('./cross-index')
const {prior,name,detect}=require('./beam-stages').select('beam-window')
const root='data/int-results/integral-',dir=root+name
fs.mkdirSync(dir,{recursive:true})
for(const page of pages){
	const base=root+prior+'/'+page
	const input=JSON.parse(fs.readFileSync(base+'.json','utf8')),ctx=index(input),{r}=ctx
	const im=decodeGray('data/muscima-pp/images/'+page+'.png')
	for(const proof of detect(ctx,im)){
		const s=r.stems.find(t=>t.id===proof.stem),b=r.beams.find(t=>t.id===proof.beam)
		const group=r.beamGroups.find(t=>t.includes(proof.left))
		const heads=r.heads.filter(h=>s.heads.includes(h.id))
		const before=structuredClone({stem:s,beam:b,heads,group})
		group.push(s.id)
		b.stems.push(s.id)
		b.hypothesis=true
		s.beams.push(b.id)
		s.hypothesis=true
		s.alternatives=[...(s.alternatives||[]).filter(t=>t.beamCount!==1),{beamCount:s.beamCount,source:'fără contact fizic'}]
		s.beamCount=1
		for(const h of heads){
			h.hypothesis=true
			h.duration=null
		}
		r.links.beamStem.push({stemId:s.id,beamId:b.id,hypothesis:true,contact:'detached'})
		r.signals.push({kind:'contact-prin-gol',stems:[s.id],heads:[...s.heads],beams:[b.id],proof,before,hypothesis:true,
			note:'Tijă între două contacte cu aceeași grindă. Rândul este vizibil, legătura fizică lipsește. Durata rămâne deschisă.'})
	}
	fs.copyFileSync(base+'.meta.json',dir+'/'+page+'.meta.json')
	fs.writeFileSync(dir+'/'+page+'.json',JSON.stringify(input))
}
