'use strict'
const fs=require('node:fs')
const {pages}=require('../data/muscima-pp/splits.json').waves.v1
const {decodeGray}=require('../tools/muscima/png')
const {proposals,apply}=require('./pen-transfer')
const {candidates,attach}=require('./pen-transfer-flags')
const root='data/int-results/',dir=root+'integral-pen-transfer/'
fs.mkdirSync(dir,{recursive:true})
for(const page of pages){
	const base=root+'integral-ledger-fragments/'+page
	const input=JSON.parse(fs.readFileSync(base+'.json','utf8'))
	const m=JSON.parse(fs.readFileSync(root+'pen-continuity/'+page+'.json','utf8'))
	const im=decodeGray('data/muscima-pp/images/'+page+'.png')
	const before=input.relations.signals.length
	for(const p of proposals(input,m,im)){
		console.log(page,JSON.stringify(p))
		apply(input.relations,p)
	}
	for(const p of candidates(input,m,im)){
		console.log(page,JSON.stringify(p))
		attach(input.relations,p)
	}
	if(input.brain&&input.relations.signals.length!==before){
		input.priorBrain=input.brain
		delete input.brain
	}
	fs.copyFileSync(base+'.meta.json',dir+page+'.meta.json')
	fs.writeFileSync(dir+page+'.json',JSON.stringify(input))
}
