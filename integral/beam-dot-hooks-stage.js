'use strict'
const fs=require('fs')
const {pages}=require('../data/muscima-pp/splits.json').waves.v1
const {decodeGray}=require('../tools/muscima/png')
const {index}=require('./cross-index')
const {beam}=require('./beam-record')
const {prior,name,detect}=require('./beam-stages').select('beam-dot-hooks')
const root='data/int-results/integral-',dir=root+name
fs.mkdirSync(dir,{recursive:true})
for(const page of pages){
	const base=root+prior+'/'+page
	const input=JSON.parse(fs.readFileSync(base+'.json','utf8')),ctx=index(input),{r}=ctx
	for(const c of detect(ctx,decodeGray('data/muscima-pp/images/'+page+'.png'))){
		const id=1+Math.max(-1,...r.beams.map(b=>b.id))
		const s=r.stems.find(s=>s.id===c.stem)
		const i=r.unexplained.findIndex(t=>t.id===c.stroke&&t.kind==='trăsătură'),t=r.unexplained[i]
		const before=structuredClone({stems:[s],records:[{key:'unexplained',i,t}]})
		r.beams.push({...beam(ctx.raw,id,c.line,[s.id]),edges:[c.edge],hook:true})
		s.alternatives.push({source:'grindă-ambiguă',beamCount:s.beamCount})
		s.beams.push(id)
		s.beamCount=s.beams.length
		t.touches.beams.push(id)
		r.links.beamStem.push({stemId:s.id,beamId:id,hypothesis:true,contact:c.contact})
		r.signals.push({kind:'grindă-ambiguă',stems:[s.id],heads:s.heads.slice(),beams:[id],proof:c,before,
			items:[{kind:t.kind,id:t.id}],hypothesis:true,note:'Ramură terminală liberă între tije. Durata rămâne deschisă.'})
		if(!c.existing)r.signals.push({kind:'punct-ambiguu',heads:[c.head],stems:[c.previous],dots:1,
			items:[{kind:'masă',id:c.dot}],readings:['fără punct','1 punct'],hypothesis:true})
	}
	fs.copyFileSync(base+'.meta.json',dir+'/'+page+'.meta.json')
	fs.writeFileSync(dir+'/'+page+'.json',JSON.stringify(input))
}
