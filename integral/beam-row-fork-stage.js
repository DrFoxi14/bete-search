'use strict'
const fs=require('fs')
const {pages}=require('../data/muscima-pp/splits.json').waves.v1
const {decodeGray}=require('../tools/muscima/png')
const {index}=require('./cross-index')
const {prior,name,detect}=require('./beam-stages').select('beam-row-fork')
const root='data/int-results/integral-',dir=root+name
fs.mkdirSync(dir,{recursive:true})
for(const page of pages){
	const base=root+prior+'/'+page
	const input=JSON.parse(fs.readFileSync(base+'.json','utf8')),ctx=index(input),{r}=ctx
	for(const c of detect(ctx,decodeGray('data/muscima-pp/images/'+page+'.png'))){
		const stems=c.members.map(i=>r.stems.find(s=>s.id===i))
		const records=c.records.map(i=>r.unexplained.find(t=>t.kind==='trăsătură'&&t.id===i))
		const heads=r.heads.filter(h=>h.stems.some(i=>c.members.includes(i)))
		const before=structuredClone({stems,records,heads})
		const id=1+Math.max(-1,...r.beams.map(t=>t.id))
		const bar=require('./beam-record').beam(ctx.raw,id,c.line,c.members)
		Object.assign(bar,{lineIds:[c.line,c.extra],edges:c.track,open:true})
		r.beams.push(bar)
		for(const [i,s] of stems.entries()){
			s.beams.push(id)
			s.beamCount=s.beams.length
			s.hypothesis=true
			r.links.beamStem.push({stemId:s.id,beamId:id,hypothesis:true,contact:c.contact[i]})
		}
		for(const h of heads){h.duration=null;h.hypothesis=true}
		for(const t of records)t.touches.beams.push(id)
		r.signals.push({kind:'grindă-ambiguă',stems:c.members,beams:[id],hypothesis:true,proof:c,before,
			items:records.map(t=>({kind:t.kind,id:t.id})),reservedLines:bar.lineIds,
			note:'Traseu comun cu portativul. Un capăt este separat, celălalt trece prin rândul portativului. Numărul de grinzi este condiționat de această asociere.'})
	}
	fs.copyFileSync(base+'.meta.json',dir+'/'+page+'.meta.json')
	fs.writeFileSync(dir+'/'+page+'.json',JSON.stringify(input))
}
