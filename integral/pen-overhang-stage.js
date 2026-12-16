'use strict'
const fs=require('node:fs')
const {pages}=require('../data/muscima-pp/splits.json').waves.v1
const {decodeGray}=require('../tools/muscima/png')
const {gaps}=require('./pen-overhang')
const root='data/int-results/',dir=root+'integral-pen-overhang/'
fs.mkdirSync(dir,{recursive:true})
for(const page of pages){
	const base=root+'integral-pen-crossing/'+page
	const input=JSON.parse(fs.readFileSync(base+'.json','utf8'))
	const im=decodeGray('data/muscima-pp/images/'+page+'.png')
	const proofs=gaps(input,im)
	if(proofs.length){
		input.relations.openBeamContacts=proofs
		if(input.brain){
			input.priorBrain=input.brain
			delete input.brain
		}
		console.log(page,proofs.map(p=>[p.beam,p.contacts.map(t=>t.stem)]))
	}
	fs.copyFileSync(base+'.meta.json',dir+page+'.meta.json')
	fs.writeFileSync(dir+page+'.json',JSON.stringify(input))
}
