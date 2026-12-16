'use strict'
const fs=require('fs')
const {pages}=require('../data/muscima-pp/splits.json').waves.v1
const {decodeGray}=require('../tools/muscima/png')
const {index}=require('./cross-index')
const {prior,name,detect}=require('./beam-stages').select('flag-conflicts')
const root='data/int-results/integral-',dir=root+name
fs.mkdirSync(dir,{recursive:true})
for(const page of pages){
	const base=root+prior+'/'+page
	const input=JSON.parse(fs.readFileSync(base+'.json','utf8')),ctx=index(input),{r}=ctx
	for(const p of detect(ctx,decodeGray('data/muscima-pp/images/'+page+'.png'))){
		const s=r.stems.find(s=>s.id===p.stem),heads=r.heads.filter(h=>s.heads.includes(h.id))
		const before=structuredClone({signal:r.signals[p.index],stem:s,heads})
		for(const h of heads)Object.assign(h,{duration:null,hypothesis:true})
		s.alternatives=s.alternatives.filter(q=>q.source!=='steag')
		r.signals[p.index]={kind:'steag-incompatibil-cu-grupul',heads:s.heads,stems:[s.id],beams:p.beams,
			hypothesis:true,proof:p,before,
			note:'În lectura cu grinzi, vechea atribuire de steag nu se susține. Istoricul păstrează alternativa și cerneala.'}
	}
	fs.copyFileSync(base+'.meta.json',dir+'/'+page+'.meta.json')
	fs.writeFileSync(dir+'/'+page+'.json',JSON.stringify(input))
}
