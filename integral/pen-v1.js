'use strict'
const fs=require('node:fs')
const {pages}=require('../data/muscima-pp/splits.json').waves.v1
const {decodeGray}=require('../tools/muscima/png')
const {motifs,readings}=require('./pen-motifs')
const dir='data/int-results/pen-motifs/'
fs.mkdirSync(dir,{recursive:true})
for(const page of pages){
	const {res,relations}=JSON.parse(fs.readFileSync('data/int-results/integral-ledger-fragments/'+page+'.json','utf8'))
	const im=decodeGray('data/muscima-pp/images/'+page+'.png')
	const result=motifs(res,relations.staves,im)
	fs.writeFileSync(dir+page+'.json',JSON.stringify({...result,readings:readings(result)}))
	console.log(page,result.notes.length,result.pairs.length,result.flags.length)
}
