'use strict'
const fs=require('fs')
const {pages}=require('../data/muscima-pp/splits.json').waves.v1
const {decodeGray}=require('../tools/muscima/png')
const {index}=require('./cross-index')
const {prior,name,detect}=require('./beam-stages').select('beam-extra-contacts')
const root='data/int-results/integral-',dir=root+name
fs.mkdirSync(dir,{recursive:true})
for(const page of pages){
	const base=root+prior+'/'+page
	const input=JSON.parse(fs.readFileSync(base+'.json','utf8')),ctx=index(input),{r}=ctx
	for(const c of detect(ctx,decodeGray('data/muscima-pp/images/'+page+'.png'))){
		const bar=r.beams.find(b=>b.id===c.beam)
		const stems=r.stems.filter(s=>c.added.includes(s.id))
		const before=structuredClone({bar,stems})
		bar.hypothesis=true
		for(const s of stems){
			bar.stems.push(s.id)
			s.beams.push(bar.id)
			s.hypothesis=true
			const contact=c.masses.some(t=>t.stem===s.id)?'mass':'joint'
			r.links.beamStem.push({stemId:s.id,beamId:bar.id,hypothesis:true,contact})
		}
		r.signals.push({kind:'grindă-ambiguă',heads:stems.flatMap(s=>s.heads),stems:c.stems,beams:[c.base,c.beam],proof:c,before,
			hypothesis:true,note:'Contacte suplimentare pe traseul grinzii. Durata și alternativele anterioare rămân deschise.'})
	}
	fs.copyFileSync(base+'.meta.json',dir+'/'+page+'.meta.json')
	fs.writeFileSync(dir+'/'+page+'.json',JSON.stringify(input))
}
