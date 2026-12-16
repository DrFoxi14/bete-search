'use strict'
const fs=require('node:fs')
const {pages}=require('../data/muscima-pp/splits.json').waves.v1
const {decodeGray}=require('../tools/muscima/png')
const {candidates,apply}=require('./pen-reversal')
const root='data/int-results/',dir=root+'integral-pen-reversal/'
fs.mkdirSync(dir,{recursive:true})
for(const page of pages){
	const base=root+'integral-pen-anchor/'+page
	const input=JSON.parse(fs.readFileSync(base+'.json','utf8'))
	const motifs=JSON.parse(fs.readFileSync(root+'pen-route/'+page+'.json','utf8'))
	const im=decodeGray('data/muscima-pp/images/'+page+'.png')
	const proofs=candidates(input,motifs,im)
	for(const p of proofs)apply(input.relations,p)
	if(proofs.length&&input.brain){
		input.priorBrain=input.brain
		delete input.brain
	}
	fs.copyFileSync(base+'.meta.json',dir+page+'.meta.json')
	fs.writeFileSync(dir+page+'.json',JSON.stringify(input))
	if(proofs.length)console.log(page,proofs.map(p=>p.stem))
}
