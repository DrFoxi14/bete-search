'use strict'
const fs=require('node:fs')
const {pages}=require('../data/muscima-pp/splits.json').waves.v1
const {decodeGray}=require('../tools/muscima/png')
const {pair}=require('./pen-flag-stages')
const [before,stage]=pair(process.argv[2])
const {stages}=require('./page-engine')
const index=stages.indexOf(stage.slice(4))
if(index<=0||'pen-'+stages[index-1]!==before)throw Error('Unexpected page stage predecessor for '+stage)
const {candidates,apply}=['pen-beam-witness','pen-group-fill','pen-level-projection'].includes(stage)?require('./score-'+stage.slice(4)):require('./'+stage)
const root='data/int-results/',out=root+'integral-'+stage+'/'
fs.mkdirSync(out,{recursive:true})
for(const page of pages){
	const base=root+'integral-'+before+'/'+page
	const input=JSON.parse(fs.readFileSync(base+'.json'))
	const im=decodeGray('data/muscima-pp/images/'+page+'.png')
	const proofs=candidates(input,im)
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
