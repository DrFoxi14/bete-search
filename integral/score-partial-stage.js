'use strict'
const fs=require('node:fs')
const {pages}=require('../data/muscima-pp/splits.json').waves.v1
const {dir,source}=require('./score-source')
const {partial}=require('./score-partial')
const {across}=require('./score-bar-branch')
for(const page of pages){
	const read=k=>JSON.parse(fs.readFileSync(dir+page+'.'+k+'.json'))
	const m=read('fill'),v=read('voices'),o=read('ordered')
	const prior=JSON.parse(fs.readFileSync(dir+'coexist/'+page+'.json'))
	const omitted=across(JSON.parse(fs.readFileSync(source+'/'+page+'.json')).relations)
	const results=prior.chains.flatMap((c,k)=>c.pending.map(id=>partial(m,v,o,v.timeline.chains[k],c,id,omitted)))
	for(const t of results)console.log(page,t.bars,t.reason||[...new Set(t.solutions.map(q=>q.ticks))],t.parts.map(p=>[p.index,p.readings.length]))
	fs.writeFileSync(dir+page+'.partial.json',JSON.stringify({results,unit:m.unit,conditional:true,reconstructed:false,
		assumptions:[...v.assumptions,'local-monophony','all-listed-events','all-levels-on-individually-supported-sides']}))
}
