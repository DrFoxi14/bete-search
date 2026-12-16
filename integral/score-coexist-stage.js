'use strict'
const fs=require('node:fs')
const {pages}=require('../data/muscima-pp/splits.json').waves.v1
const {source,dir:input}=require('./score-source')
const {pageChains}=require('./score-page-chains')
const dir=input+'coexist/'
fs.mkdirSync(dir,{recursive:true})
for(const page of pages){
	const read=k=>JSON.parse(fs.readFileSync(input+page+'.'+k+'.json'))
	const m=read('fill'),v=read('voices'),o=read('ordered')
	const r=JSON.parse(fs.readFileSync(source+'/'+page+'.json')).relations
	const result=pageChains(r,m,v,o,{singleTracks:process.argv.includes('--single-tracks'),uniform:process.argv.includes('--uniform')})
	for(const chain of result.chains){
		if(chain.uniform)console.log(page,'constant-meter',chain.uniform.order,chain.uniform.ticks)
		else console.log(page,chain.readings.map(t=>t.id+'-'+t.source),chain.pending,chain.witnesses.length,chain.witnesses[0]?.events.length)
	}
	fs.writeFileSync(dir+page+'.json',JSON.stringify(result))
}
