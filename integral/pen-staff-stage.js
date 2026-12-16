'use strict'
const fs=require('node:fs')
const {pages}=require('../data/muscima-pp/splits.json').waves.v1
const {decodeGray}=require('../tools/muscima/png')
const {index}=require('./cross-index')
const {candidates,project}=require('./pen-staff')
const root='data/int-results/',dir=root+'integral-pen-staff/'
fs.mkdirSync(dir,{recursive:true})
for(const page of pages){
	const base=root+'integral-pen-ledgers/'+page
	const input=JSON.parse(fs.readFileSync(base+'.json','utf8'))
	const im=decodeGray('data/muscima-pp/images/'+page+'.png')
	const proofs=candidates(index(input),im)
	for(const proof of proofs)project(input.relations,proof)
	if(proofs.length&&input.brain){
		input.priorBrain=input.brain
		delete input.brain
	}
	fs.copyFileSync(base+'.meta.json',dir+page+'.meta.json')
	fs.writeFileSync(dir+page+'.json',JSON.stringify(input))
}
