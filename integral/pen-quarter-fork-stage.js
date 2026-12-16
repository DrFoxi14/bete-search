'use strict'
const fs=require('node:fs')
const {pages}=require('../data/muscima-pp/splits.json').waves.v1
const {decodeGray}=require('../tools/muscima/png')
const rests=require('./pen-quarter-fork'),voids=require('./pen-row-void')
const root='data/int-results/',dir=root+'integral-pen-quarter-fork/'
fs.mkdirSync(dir,{recursive:true})
for(const page of pages){
	const base=root+'integral-pen-group-review/'+page
	const input=JSON.parse(fs.readFileSync(base+'.json','utf8'))
	const im=decodeGray('data/muscima-pp/images/'+page+'.png')
	const forks=rests.candidates(input,im)
	for(const p of forks)rests.apply(input,p)
	const holes=voids.candidates(input,im)
	for(const p of holes)voids.apply(input,p)
	if(forks.length||holes.length){
		if(input.brain){
			input.priorBrain=input.brain
			delete input.brain
		}
		console.log(page,forks.map(p=>p.staff),holes.map(p=>p.stem))
	}
	fs.copyFileSync(base+'.meta.json',dir+page+'.meta.json')
	fs.writeFileSync(dir+page+'.json',JSON.stringify(input))
}
