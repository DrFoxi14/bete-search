'use strict'
const fs=require('fs')
const {pages}=require('../data/muscima-pp/splits.json').waves.v1
const {decodeGray}=require('../tools/muscima/png')
const {index}=require('./cross-index')
const {prior,name,detect}=require('./beam-stages').select('chord-incidence')
const root='data/int-results/integral-',dir=root+name
fs.mkdirSync(dir,{recursive:true})
for(const page of pages){
	const base=root+prior+'/'+page
	const input=JSON.parse(fs.readFileSync(base+'.json','utf8')),ctx=index(input),{g,r}=ctx
	const im=decodeGray('data/muscima-pp/images/'+page+'.png')
	for(const c of detect(ctx,im)){
		const stems=[c.source,c.target].map(i=>r.stems.find(s=>s.id===i))
		const h=r.heads.find(t=>t.id===c.head),link=r.links.headStem.findIndex(t=>t.headId===h.id)
		const k=r.signals.findIndex(t=>t.kind==='cap-prin-gol'&&t.heads.includes(h.id))
		const before=structuredClone({stems,h,link:r.links.headStem[link],signal:r.signals[k]})
		stems[0].heads=[]
		stems[1].heads.push(h.id)
		for(const s of stems)s.hypothesis=true
		Object.assign(h,{stems:[c.target],hypothesis:true,duration:null})
		r.links.headStem[link]={headId:h.id,stemId:c.target,contact:name,hypothesis:true}
		r.signals[k]={kind:'cap-sau-acord',heads:[h.id],stems:[c.source,c.target],before,proof:c,hypothesis:true,
			note:'Ramură incidentă direct pe tija vecină. Legătura anterioară urmează portativul. Tija rămasă fără cap și durata sunt deschise.'}
	}
	fs.copyFileSync(base+'.meta.json',dir+'/'+page+'.meta.json')
	fs.writeFileSync(dir+'/'+page+'.json',JSON.stringify(input))
}
