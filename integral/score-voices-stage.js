'use strict'
const fs=require('node:fs')
const {pages}=require('../data/muscima-pp/splits.json').waves.v1
const {analyze}=require('./score-voices')
const {timeline}=require('./score-time')
const dir='data/int-results/score-system/'
for(const page of pages){
	const m=JSON.parse(fs.readFileSync(dir+page+'.fill.json','utf8'))
	const result=analyze(m)
	const {relations}=JSON.parse(fs.readFileSync('data/int-results/integral-ledger-fragments/'+page+'.json','utf8'))
	result.timeline=timeline(result,relations)
	fs.writeFileSync(dir+page+'.voices.json',JSON.stringify(result))
	const counts=a=>[a.length,a.filter(t=>t.mono.length).length,a.filter(t=>t.common.length).length]
	console.log(page,counts(result.pairs),counts(result.systems))
}
