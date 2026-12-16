'use strict'
const fs=require('node:fs')
const {pages}=require('../data/muscima-pp/splits.json').waves.v1
const {decodeGray}=require('../tools/muscima/png')
const {index}=require('./cross-index')
const {transfer}=require('./pen-ledgers')
const root='data/int-results/',dir=root+'integral-pen-ledgers/'
fs.mkdirSync(dir,{recursive:true})
for(const page of pages){
	const base=root+'integral-pen-transfer/'+page
	const input=JSON.parse(fs.readFileSync(base+'.json','utf8'))
	const m=JSON.parse(fs.readFileSync(root+'pen-continuity/'+page+'.json','utf8'))
	const im=decodeGray('data/muscima-pp/images/'+page+'.png')
	const ctx=index(input)
	const proofs=transfer(ctx,im,m)
	const enclosed=require('./pen-enclosed').defer(ctx)
	if((proofs.length||enclosed.length)&&input.brain){
		input.priorBrain=input.brain
		delete input.brain
	}
	fs.copyFileSync(base+'.meta.json',dir+page+'.meta.json')
	fs.writeFileSync(dir+page+'.json',JSON.stringify(input))
	if(proofs.length||enclosed.length)console.log(page,proofs.length,enclosed.length)
}
