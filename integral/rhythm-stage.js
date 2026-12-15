'use strict'
const fs=require('fs')
const {pages}=require('../data/muscima-pp/splits.json').waves.v1
const {closure}=require('./bridge-closure')
const {index}=require('./cross-index')
const {decodeGray}=require('../tools/muscima/png')
const {projection}=require('./rhythm-graph')
const chordPath=process.argv.includes('--chord-path')
const carrier=process.argv.includes('--carrier')
const partition=process.argv.includes('--partition')
const source='data/int-results/integral-'+(chordPath?'chord-path':carrier?'carrier':partition?'partition':'incidence')
const suffix=chordPath?'-chord-path':carrier?'-carrier':partition?'-partition':''
const dir='data/int-results/integral-rhythm'+suffix
fs.mkdirSync(dir,{recursive:true})
const read=file=>JSON.parse(fs.readFileSync(file,'utf8'))
for(const page of pages){
	const base=read('data/muscima-pp/out/D5/'+page+'.json')
	const current=read(source+'/'+page+'.json')
	const ctx=index(current),closures=new Map()
	const im=decodeGray('data/muscima-pp/images/'+page+'.png')
	for(const signal of current.relations.signals){
		const proof=closure(ctx,im,signal)
		if(proof)closures.set(signal,proof)
	}
	fs.writeFileSync(dir+'/'+page+'.json',JSON.stringify(projection(base.relations,current.relations,closures),null,'\t'))
}
