'use strict'
const fs=require('fs')
const {pages}=require('../data/muscima-pp/splits.json').waves.v1
const {index}=require('./cross-index')
const {decodeGray}=require('../tools/muscima/png')
const {attachments}=require('./beam-attachment')
const dir='data/int-results/integral-attachment'
fs.mkdirSync(dir,{recursive:true})
for(const page of pages){
	const base='data/int-results/integral-mass-cut/'+page
	const input=JSON.parse(fs.readFileSync(base+'.json','utf8')),ctx=index(input),{r}=ctx
	const im=decodeGray('data/muscima-pp/images/'+page+'.png')
	const changes=attachments(ctx,im)
	for(const c of changes){
		const s=r.stems.find(t=>t.id===c.stem),b=r.beams.find(t=>t.id===c.beam)
		const group=r.beamGroups.find(t=>t.includes(b.stems[0]))
		const heads=r.heads.filter(h=>h.stems.some(i=>i===s.id||group.includes(i)))
		c.before=structuredClone({stem:s,beam:b,group,heads})
		if(s.alternatives?.some(a=>a.beamCount!==undefined)){
			s.alternatives=s.alternatives.filter(a=>a.beamCount!==1||a.source==='steag')
			s.alternatives.push({source:'prior incidence',beamCount:s.beamCount})
		}
		s.beamCount=1
		s.beams.push(b.id)
		s.hypothesis=true
		b.stems.push(s.id)
		b.hypothesis=true
		group.push(s.id)
		r.links.beamStem.push({stemId:s.id,beamId:b.id,hypothesis:true})
		for(const h of heads)h.duration=null
	}
	fs.copyFileSync(base+'.meta.json',dir+'/'+page+'.meta.json')
	fs.writeFileSync(dir+'/'+page+'.json',JSON.stringify(input))
	fs.writeFileSync(dir+'/'+page+'.changes.json',JSON.stringify(changes))
}
