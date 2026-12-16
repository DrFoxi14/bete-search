'use strict'
const fs=require('node:fs')
const {pages}=require('../data/muscima-pp/splits.json').waves.v1
const {decodeGray}=require('../tools/muscima/png')
const profile=require('./pen-beam-profile'),branch=require('./pen-row-branch')
const root='data/int-results/',dir=root+'integral-pen-beam-profile/'
fs.mkdirSync(dir,{recursive:true})
for(const page of pages){
	const base=root+'integral-pen-page-profile/'+page
	const input=JSON.parse(fs.readFileSync(base+'.json','utf8'))
	const im=decodeGray('data/muscima-pp/images/'+page+'.png')
	const proofs=profile.candidates(input,im),branches=branch.candidates(input,im)
	for(const p of proofs)profile.apply(input,p)
	for(const p of branches)branch.apply(input,p)
	if(proofs.length||branches.length){
		if(input.brain){
			input.priorBrain=input.brain
			delete input.brain
		}
		console.log(page,proofs.map(p=>[p.head,p.stem,p.mass]),branches)
	}
	fs.copyFileSync(base+'.meta.json',dir+page+'.meta.json')
	fs.writeFileSync(dir+page+'.json',JSON.stringify(input))
}
