'use strict'
const fs=require('fs')
const {pages}=require('../data/muscima-pp/splits.json').waves.v1
const {decodeGray}=require('../tools/muscima/png')
const {index}=require('./cross-index')
const {prior,name,detect}=require('./beam-stages').select('chord-signs')
const root='data/int-results/integral-',dir=root+name
fs.mkdirSync(dir,{recursive:true})
for(const page of pages){
	const base=root+prior+'/'+page
	const input=JSON.parse(fs.readFileSync(base+'.json','utf8')),ctx=index(input),{r}=ctx
	const im=decodeGray('data/muscima-pp/images/'+page+'.png')
	for(const c of detect(ctx,im)){
		for(const link of c.links){
			if(r.links.accidentalHead.some(t=>t.symbol===link.symbol))continue
			const kind=r.symbols.find(t=>t.id===link.symbol).kind
			const readings=kind==='becar-sau-diez'?['becar','diez']:[kind]
			r.links.accidentalHead.push({...link,readings,chord:c.stem,staff:c.staff,prior:c.prior,hypothesis:true})
		}
	}
	fs.copyFileSync(base+'.meta.json',dir+'/'+page+'.meta.json')
	fs.writeFileSync(dir+'/'+page+'.json',JSON.stringify(input))
}
