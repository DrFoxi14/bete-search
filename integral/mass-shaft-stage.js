'use strict'
const fs=require('fs')
const {pages}=require('../data/muscima-pp/splits.json').waves.v1
const {decodeGray}=require('../tools/muscima/png')
const {index}=require('./cross-index')
const {beam,release}=require('./beam-record')
const {prior,name,detect}=require('./beam-stages').select('mass-shaft-path')
const root='data/int-results/integral-',dir=root+name
fs.mkdirSync(dir,{recursive:true})
for(const page of pages){
	const base=root+prior+'/'+page
	const input=JSON.parse(fs.readFileSync(base+'.json','utf8')),ctx=index(input),{r,g}=ctx
	const changes=[]
	for(const proof of detect(ctx,decodeGray('data/muscima-pp/images/'+page+'.png'))){
		const {id,line,body,mass}=proof
		const slot=r.beams.findIndex(b=>b.id===id),previous=r.beams[slot]
		const contacts=[]
		const sites=new Set(g.edges.filter(e=>body.includes(e.id)).flatMap(e=>[e.a,e.b]))
		const adjacent=new Set(g.edges.filter(e=>sites.has(e.a)||sites.has(e.b)).map(e=>e.id))
		for(const field of ['unexplained','residual','disagree'])for(const [i,t] of r[field].entries()){
			if(!t.touches?.beams?.includes(id))continue
			if(t.kind==='masă'&&t.id===mass||t.edges?.some(j=>adjacent.has(j)))continue
			contacts.push({field,i,beams:t.touches.beams})
			t.touches.beams=t.touches.beams.filter(j=>j!==id)
		}
		r.beams[slot]={...beam(ctx.raw,id,line,previous.stems),edges:body,massIds:[mass]}
		changes.push({beam:id,previous,contacts,proof})
	}
	release(ctx,changes)
	for(const change of changes)r.signals.push({kind:'traseu-prin-masă',hypothesis:true,beamId:change.beam,...change,
		note:'Traseul comun ajunge la o tijă prin masă și la cealaltă printr-o ramură. Durata rămâne neschimbată.'})
	fs.copyFileSync(base+'.meta.json',dir+'/'+page+'.meta.json')
	fs.writeFileSync(dir+'/'+page+'.json',JSON.stringify(input))
}
