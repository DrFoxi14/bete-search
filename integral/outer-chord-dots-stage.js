'use strict'
const fs=require('fs')
const {pages}=require('../data/muscima-pp/splits.json').waves.v1
const {decodeGray}=require('../tools/muscima/png')
const {index}=require('./cross-index')
const {prior,name,detect}=require('./beam-stages').select('outer-chord-dots')
const root='data/int-results/integral-',dir=root+name
fs.mkdirSync(dir,{recursive:true})
for(const page of pages){
	const base=root+prior+'/'+page
	const input=JSON.parse(fs.readFileSync(base+'.json','utf8')),ctx=index(input),{r}=ctx
	const im=decodeGray('data/muscima-pp/images/'+page+'.png')
	for(const proof of detect(ctx,im)){
		for(const {head,mass} of proof.links){
			r.signals.push({kind:'punct-ambiguu',heads:[head],stems:[proof.stem],dots:1,hypothesis:true,
				items:[{kind:'masă',id:mass}],readings:['fără punct','1 punct'],proof:{...proof,masses:[mass]},
				note:'Pereche de componente izolate de o parte și de alta a liniei suplimentare. Durata rămâne deschisă.'})
		}
	}
	fs.copyFileSync(base+'.meta.json',dir+'/'+page+'.meta.json')
	fs.writeFileSync(dir+'/'+page+'.json',JSON.stringify(input))
}
