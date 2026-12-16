'use strict'
const fs=require('fs')
const {pages}=require('../data/muscima-pp/splits.json').waves.v1
const {decodeGray}=require('../tools/muscima/png')
const {index}=require('./cross-index')
const {withdraw}=require('./withdraw-bar')
const {prior,name,detect}=require('./beam-stages').select('clef-spines')
const root='data/int-results/integral-',dir=root+name
fs.mkdirSync(dir,{recursive:true})
for(const page of pages){
	const base=root+prior+'/'+page
	const input=JSON.parse(fs.readFileSync(base+'.json','utf8')),ctx=index(input),{r}=ctx
	const im=decodeGray('data/muscima-pp/images/'+page+'.png')
	for(const proof of detect(ctx,im)){
		const c=r.symbols.find(t=>t.id===proof.symbol)
		const before=withdraw(r,proof)
		before.symbol=structuredClone(c)
		before.columns=[...r.columns.entries()].filter(([,t])=>proof.columns.includes(t.id))
		r.columns=r.columns.filter(t=>!proof.columns.includes(t.id))
		c.edges.push(...proof.body)
		c.spine={line:proof.line,hypothesis:true}
		r.signals.push({kind:'bară-sau-cheie',symbol:c.id,staff:c.staff,proof,before,
			reservedLines:[proof.line],hypothesis:true,
			note:'Trăsătura inițială are contacte comune cu cheia Do pe rândurile interioare. Limita inițială rămâne deschisă.'})
	}
	fs.copyFileSync(base+'.meta.json',dir+'/'+page+'.meta.json')
	fs.writeFileSync(dir+'/'+page+'.json',JSON.stringify(input))
}
