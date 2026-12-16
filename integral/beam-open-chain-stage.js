'use strict'
const fs=require('fs')
const {pages}=require('../data/muscima-pp/splits.json').waves.v1
const {decodeGray}=require('../tools/muscima/png')
const {index}=require('./cross-index')
const {beam}=require('./beam-record')
const {prior,name,detect}=require('./beam-stages').select('beam-open-chain')
const root='data/int-results/integral-',dir=root+name
fs.mkdirSync(dir,{recursive:true})
for(const page of pages){
	const base=root+prior+'/'+page
	const input=JSON.parse(fs.readFileSync(base+'.json','utf8')),ctx=index(input),{r}=ctx
	for(const c of detect(ctx,decodeGray('data/muscima-pp/images/'+page+'.png'))){
		const id=1+Math.max(-1,...r.beams.map(b=>b.id))
		const stems=r.stems.filter(s=>c.stems.includes(s.id))
		const heads=r.heads.filter(h=>stems.some(s=>s.heads.includes(h.id)))
		const before=structuredClone({stems,heads})
		r.beams.push({...beam(ctx.raw,id,c.line,c.stems),edges:c.tracks[0]})
		r.beamGroups.push(c.stems.slice())
		for(const s of stems){
			s.alternatives.push({source:'grindă-ambiguă',beamCount:s.beamCount})
			s.beams.push(id)
			s.beamCount=1
			s.hypothesis=true
			r.links.beamStem.push({stemId:s.id,beamId:id,hypothesis:true,contact:s.id===c.other?c.joint.contact:'joint'})
		}
		for(const h of heads){
			h.duration=null
			h.hypothesis=true
		}
		r.signals.push({kind:'grindă-ambiguă',heads:heads.map(h=>h.id),stems:c.stems,beams:[id],proof:c,before,hypothesis:true,
			note:c.joint.contact==='mass'?'Tija intră în masa terminală a grinzii. Capul și sensul rămân deschise.':'Un cap propus coincide cu trecerea grinzii. Sensul tijei și identitatea capului rămân în conflict.'})
	}
	fs.copyFileSync(base+'.meta.json',dir+'/'+page+'.meta.json')
	fs.writeFileSync(dir+'/'+page+'.json',JSON.stringify(input))
}
