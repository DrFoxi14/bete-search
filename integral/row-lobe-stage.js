'use strict'
const fs=require('fs')
const {pages}=require('../data/muscima-pp/splits.json').waves.v1
const {decodeGray}=require('../tools/muscima/png')
const {index}=require('./cross-index')
const {prior,name,detect}=require('./beam-stages').select('row-lobe')
const root='data/int-results/integral-',dir=root+name
fs.mkdirSync(dir,{recursive:true})
for(const page of pages){
	const base=root+prior+'/'+page
	const input=JSON.parse(fs.readFileSync(base+'.json','utf8')),ctx=index(input)
	const im=decodeGray('data/muscima-pp/images/'+page+'.png')
	for(const proof of detect(ctx,im)){
		ctx.r.signals.push({kind:'punct-pe-contur-ambiguu',heads:[proof.head],stems:[proof.stem],dots:1,hypothesis:true,
			items:[{kind:'lob',id:proof.mass,lobe:proof.lobe}],readings:['fără punct','1 punct'],proof,
			note:'Lob terminal separat de rând prin hârtie, cu două vârfuri distincte în conturul comun. Durata rămâne deschisă.'})
	}
	fs.copyFileSync(base+'.meta.json',dir+'/'+page+'.meta.json')
	fs.writeFileSync(dir+'/'+page+'.json',JSON.stringify(input))
}
