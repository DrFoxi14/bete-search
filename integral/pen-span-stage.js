'use strict'
const fs=require('node:fs')
const {pages}=require('../data/muscima-pp/splits.json').waves.v1
const {decodeGray}=require('../tools/muscima/png')
const {spans,apply}=require('./pen-span')
const root='data/int-results/',dir=root+'integral-pen-span/'
fs.mkdirSync(dir,{recursive:true})
for(const page of pages){
	const base=root+'integral-pen-turn/'+page
	const input=JSON.parse(fs.readFileSync(base+'.json','utf8'))
	const im=decodeGray('data/muscima-pp/images/'+page+'.png')
	const motifs=JSON.parse(fs.readFileSync(root+'pen-junction/'+page+'.json','utf8'))
	const proofs=spans(input,motifs,im)
	for(const p of proofs)apply(input.relations,p,input.res)
	if(proofs.length&&input.brain){
		input.priorBrain=input.brain
		delete input.brain
	}
	fs.copyFileSync(base+'.meta.json',dir+page+'.meta.json')
	fs.writeFileSync(dir+page+'.json',JSON.stringify(input))
	if(proofs.length)console.log(page,proofs.map(p=>p.beam))
}
