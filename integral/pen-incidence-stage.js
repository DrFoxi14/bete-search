'use strict'
const fs=require('node:fs')
const {pages}=require('../data/muscima-pp/splits.json').waves.v1
const {options,project}=require('./pen-incidence')
const root='data/int-results/',dir=root+'integral-pen-incidence/'
fs.mkdirSync(dir,{recursive:true})
for(const page of pages){
	const base=root+'integral-pen-staff/'+page
	const input=JSON.parse(fs.readFileSync(base+'.json','utf8'))
	const choices=options(input.relations)
	for(const q of choices)project(input.relations,q)
	if(choices.length&&input.brain){
		input.priorBrain=input.brain
		delete input.brain
	}
	fs.copyFileSync(base+'.meta.json',dir+page+'.meta.json')
	fs.writeFileSync(dir+page+'.json',JSON.stringify(input))
}
