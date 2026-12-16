'use strict'
const fs=require('node:fs')
const {pages}=require('../data/muscima-pp/splits.json').waves.v1
const {solve}=require('./score-shared-voices')
const root='data/int-results/',dir=root+'score-pen-shared-voices/'
for(const page of pages){
	const input=JSON.parse(fs.readFileSync(root+'integral-pen-shared-voices/'+page+'.json'))
	const m=JSON.parse(fs.readFileSync(dir+page+'.fill.json'))
	const results=input.relations.signals.filter(t=>t.source==='pen-shared-voices').map(t=>solve(m,t.proof))
	fs.writeFileSync(dir+page+'.shared.json',JSON.stringify(results))
	if(results.length)console.log(page,results.map(r=>r.solutions.map(t=>t.events.map(e=>e.ticks.join('/')).join())))
}
