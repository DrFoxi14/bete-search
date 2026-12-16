'use strict'
const fs=require('node:fs')
const {pages}=require('../data/muscima-pp/splits.json').waves.v1
const {decodeGray}=require('../tools/muscima/png')
const {candidates}=require('./pen-row-rest-domain')
const {requests,apply}=require('./score-row-rest-domain')
const root='data/int-results/',out=root+'integral-pen-row-rest-domain/'
fs.mkdirSync(out,{recursive:true})
for(const page of pages){
	const base=root+'integral-pen-curl-levels/'+page
	const input=JSON.parse(fs.readFileSync(base+'.json'))
	const im=decodeGray('data/muscima-pp/images/'+page+'.png')
	const read=k=>JSON.parse(fs.readFileSync(root+'score-pen-curl-levels/'+page+'.'+k+'.json'))
	const report=requests(read('fill'),read('voices'),candidates(input,im))
	fs.writeFileSync(out+page+'.requests.json',JSON.stringify(report))
	const proofs=report.filter(t=>t.proposed)
	for(const p of proofs)apply(input,p)
	if(proofs.length){
		if(input.brain){
			input.priorBrain=input.brain
			delete input.brain
		}
		console.log(page,proofs)
	}
	fs.copyFileSync(base+'.meta.json',out+page+'.meta.json')
	fs.writeFileSync(out+page+'.json',JSON.stringify(input))
}
