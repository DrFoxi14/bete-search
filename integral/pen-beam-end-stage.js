'use strict'
const fs=require('node:fs')
const {pages}=require('../data/muscima-pp/splits.json').waves.v1
const {decodeGray}=require('../tools/muscima/png')
const {candidates,apply}=require('./pen-beam-end')
const rests=require('./pen-rest-three-rows')
const root='data/int-results/',dir=root+'integral-pen-beam-end/'
fs.mkdirSync(dir,{recursive:true})
for(const page of pages){
	const base=root+'integral-pen-row-events/'+page
	const input=JSON.parse(fs.readFileSync(base+'.json','utf8'))
	const im=decodeGray('data/muscima-pp/images/'+page+'.png')
	const proofs=candidates(input,im),forks=rests.candidates(input,im)
	for(const p of proofs)apply(input,p)
	for(const p of forks)rests.apply(input,p)
	if(proofs.length||forks.length){
		if(input.brain){
			input.priorBrain=input.brain
			delete input.brain
		}
		console.log(page,proofs.map(p=>[p.parent,p.staff,p.edges]),forks)
	}
	fs.copyFileSync(base+'.meta.json',dir+page+'.meta.json')
	fs.writeFileSync(dir+page+'.json',JSON.stringify(input))
}
