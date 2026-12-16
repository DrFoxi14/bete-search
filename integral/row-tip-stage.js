'use strict'
const fs=require('fs')
const {pages}=require('../data/muscima-pp/splits.json').waves.v1
const {decodeGray}=require('../tools/muscima/png')
const {index}=require('./cross-index')
const {prior,name,detect}=require('./beam-stages').select('row-tip')
const root='data/int-results/integral-',dir=root+name
fs.mkdirSync(dir,{recursive:true})
for(const page of pages){
	const base=root+prior+'/'+page
	const input=JSON.parse(fs.readFileSync(base+'.json','utf8')),ctx=index(input)
	const im=decodeGray('data/muscima-pp/images/'+page+'.png')
	for(const proof of detect(ctx,im)){
		ctx.r.signals.push({kind:'punct-pe-ramură-ambiguu',heads:[proof.head],stems:[proof.stem],dots:1,hypothesis:true,
			items:[{kind:'trăsătură',id:proof.stroke}],readings:['fără punct','1 punct'],proof,
			note:'Ramură liberă pe rândul care trece prin cap. Durata rămâne deschisă.'})
	}
	fs.copyFileSync(base+'.meta.json',dir+'/'+page+'.meta.json')
	fs.writeFileSync(dir+'/'+page+'.json',JSON.stringify(input))
}
