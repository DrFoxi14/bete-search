'use strict'
const fs=require('node:fs')
const {pages}=require('../data/muscima-pp/splits.json').waves.v1
const {decodeGray}=require('../tools/muscima/png')
const {candidates,apply}=require('./pen-flag-row-loop')
const root='data/int-results/',dir=root+'integral-pen-flag-row-loop/'
fs.mkdirSync(dir,{recursive:true})
for(const page of pages){
	const base=root+'integral-pen-flag-shared-row/'+page
	const input=JSON.parse(fs.readFileSync(base+'.json','utf8'))
	const im=decodeGray('data/muscima-pp/images/'+page+'.png')
	const proofs=candidates(input,im)
	for(const p of proofs)apply(input,p)
	if(proofs.length){
		if(input.brain){
			input.priorBrain=input.brain
			delete input.brain
		}
		console.log(page,proofs.map(p=>[p.stem,p.strokes]))
	}
	fs.copyFileSync(base+'.meta.json',dir+page+'.meta.json')
	fs.writeFileSync(dir+page+'.json',JSON.stringify(input))
}
