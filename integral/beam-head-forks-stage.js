'use strict'
const fs=require('fs')
const {pages}=require('../data/muscima-pp/splits.json').waves.v1
const {decodeGray}=require('../tools/muscima/png')
const {index}=require('./cross-index')
const {prior,name,detect}=require('./beam-stages').select('beam-head-forks')
const root='data/int-results/integral-',dir=root+name
fs.mkdirSync(dir,{recursive:true})
for(const page of pages){
	const base=root+prior+'/'+page
	const input=JSON.parse(fs.readFileSync(base+'.json','utf8')),ctx=index(input),{r,g}=ctx
	const im=decodeGray('data/muscima-pp/images/'+page+'.png')
	for(const p of detect(ctx,im)){
		const hi=r.heads.findIndex(h=>h.id===p.head),h=r.heads[hi]
		const li=r.links.headStem.findIndex(t=>t.stemId===p.stem&&t.headId===p.head)
		const records=r.unexplained.filter(t=>t.kind==='trăsătură'&&p.records.includes(t.id))
		const source=r.signals.filter(t=>t.kind==='tijă-din-punte'&&t.stems?.includes(p.stem))
		const stem=r.stems.find(s=>s.id===p.stem)
		const before=structuredClone({stem,head:h,link:r.links.headStem[li],records,source:source.map(t=>[r.signals.indexOf(t),t])})
		stem.detachedEnd=p.tip
		stem.hypothesis=true
		const pts=p.body.flatMap(i=>g.edges.find(e=>e.id===i).points)
		const mean=k=>pts.map(t=>t[k]).sort((a,b)=>a-b).reduce((a,b)=>a+b,0)/pts.length
		r.heads[hi]={id:p.head,lineId:p.line,x:mean(0),y:mean(1),staff:h.staff,size:[0,0],stems:[p.stem],
			duration:null,hypothesis:true,alternatives:[{fill:'unresolved'}]}
		r.links.headStem[li]={headId:p.head,stemId:p.stem,contact:'detached',hypothesis:true}
		for(const t of records)t.touches.heads.push(p.head)
		for(const t of source){
			t.head='ramură separată'
			t.note='Cap candidat separat de tijă. Lectura anterioară se păstrează în arhivă.'
		}
		r.signals.push({kind:'cap-ramificat',heads:[p.head],stems:[p.stem],before,proof:p,hypothesis:true,
			reservedLines:[p.line],note:'Două ramuri terminale pe același rând. Contactul fizic, umplerea și durata rămân deschise.'})
	}
	fs.copyFileSync(base+'.meta.json',dir+'/'+page+'.meta.json')
	fs.writeFileSync(dir+'/'+page+'.json',JSON.stringify(input))
}
