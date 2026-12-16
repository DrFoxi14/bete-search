'use strict'
const fs=require('fs')
const assert=require('assert/strict')
const {pages}=require('../data/muscima-pp/splits.json').waves.v1
const {decodeGray}=require('../tools/muscima/png')
const {index}=require('./cross-index')
const {component}=require('./node-ink')
const {prior,name,detect}=require('./beam-stages').select('node-dots')
const root='data/int-results/integral-',dir=root+name
fs.mkdirSync(dir,{recursive:true})
for(const page of pages){
	const base=root+prior+'/'+page
	const input=JSON.parse(fs.readFileSync(base+'.json','utf8')),ctx=index(input),{r,g}=ctx
	const im=decodeGray('data/muscima-pp/images/'+page+'.png')
	for(const proof of detect(ctx,im)){
		let id=proof.mass
		if(proof.sourceNode!=null){
			const m=component(g,g.nodes[proof.sourceNode],im)
			assert(m)
			id=g.masses.length
			g.masses.push({id,...m})
		}
		r.signals.push({kind:'punct-ambiguu',heads:[proof.head],stems:[proof.stem],dots:1,
			items:[{kind:'masă',id}],readings:['fără punct','1 punct'],proof:{...proof,masses:[id]},
			note:'Câte o componentă izolată în spațiul fiecărui cap. Durata rămâne deschisă.'})
	}
	fs.copyFileSync(base+'.meta.json',dir+'/'+page+'.meta.json')
	fs.writeFileSync(dir+'/'+page+'.json',JSON.stringify(input))
}
