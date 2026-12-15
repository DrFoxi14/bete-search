'use strict'
const fs=require('fs')
const {pages}=require('../data/muscima-pp/splits.json').waves.v1
const {decodeGray}=require('../tools/muscima/png')
const {index}=require('./cross-index')
const {hooks}=require('./beam-hook')
const pair=process.argv.includes('--pair')
const dir='data/int-results/integral-'+(pair?'pair':'hook')
fs.mkdirSync(dir,{recursive:true})
for(const page of pages){
	const base='data/int-results/integral-'+(pair?'hook':'mass')+'/'+page
	const input=JSON.parse(fs.readFileSync(base+'.json','utf8')),ctx=index(input)
	const {r,raw}=ctx
	const changes=(pair?require('./beam-pair').pairs:hooks)(ctx,decodeGray('data/muscima-pp/images/'+page+'.png'))
	for(const c of changes){
		const members=c.stems||[c.stem]
		const stems=r.stems.filter(t=>members.includes(t.id)),heads=r.heads.filter(h=>stems.some(s=>s.heads.includes(h.id)))
		c.previous=structuredClone({stems,heads})
		const id=1+Math.max(...r.beams.map(t=>t.id))
		r.beams.push({id,lineId:c.line,lineIds:[c.line],stems:members,hypothesis:true,...raw.get(c.line).seg})
		for(const s of stems){
			r.links.beamStem.push({stemId:s.id,beamId:id,hypothesis:true})
			s.beams.push(id)
			s.beamCount=s.beams.length
			s.hypothesis=true
		}
		for(const h of heads)h.duration=null
		if(c.ambiguous)r.signals.push({kind:'grindă-ambiguă',stems:members,beams:[c.parent,id],
			note:'Traseele grinzii principale compuse nu formează un drum unic fără ramificații.'})
		c.beam=id
	}
	fs.copyFileSync(base+'.meta.json',dir+'/'+page+'.meta.json')
	fs.writeFileSync(dir+'/'+page+'.json',JSON.stringify(input))
	fs.writeFileSync(dir+'/'+page+'.changes.json',JSON.stringify(changes))
}
