'use strict'
const fs=require('node:fs')
const {pages}=require('../data/muscima-pp/splits.json').waves.v1
const {readings}=require('./pen-motifs')
const {select}=require('./pen-ownership')
const dir='data/int-results/pen-ownership/'
fs.mkdirSync(dir,{recursive:true})
for(const page of pages){
	const {res,relations}=JSON.parse(fs.readFileSync('data/int-results/integral-ledger-fragments/'+page+'.json','utf8'))
	const raw=JSON.parse(fs.readFileSync('data/int-results/pen-motifs/'+page+'.json','utf8'))
	const result=select(res,relations.staves,raw)
	fs.writeFileSync(dir+page+'.json',JSON.stringify({...result,readings:readings(result)}))
}
