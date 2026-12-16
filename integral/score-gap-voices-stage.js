'use strict'
const fs=require('node:fs')
const {pages}=require('../data/muscima-pp/splits.json').waves.v1
const {source,dir}=require('./score-source')
const {trial,continuation}=require('./score-gap-voices')
for(const page of pages){
	const read=p=>JSON.parse(fs.readFileSync(p+'.json'))
	const m=read(dir+page+'.fill'),v=read(dir+page+'.voices'),r=read(source+'/'+page).relations
	const results=v.systems.map((_,id)=>trial(r,m,v,id)).filter(Boolean)
	const {chains}=read(dir+"coexist/"+page)
	for(const q of results)q.continuation=continuation(v,chains,q)
	for(const q of results)console.log(page,q.bars,q.layout.groups,q.solutions.map(t=>t.ticks))
	fs.writeFileSync(dir+page+'.gap-voices.json',JSON.stringify(results))
}
