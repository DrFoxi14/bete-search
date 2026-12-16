'use strict'
const fs=require('node:fs')
const {pages}=require('../data/muscima-pp/splits.json').waves.v1
const {joint}=require('./score-joint-reading')
const root='data/int-results/',out=root+'score-pen-port-path/'
fs.mkdirSync(out,{recursive:true})
for(const page of pages){
	const read=k=>JSON.parse(fs.readFileSync(root+'score-pen-quarter-fork/'+page+'.'+k+'.json'))
	const m=read('fill'),v=read('voices'),o=read('ordered'),base=read('joint')
	const trials=[]
	for(const t of base.results)for(const review of t.review){
		const trial=joint(m,v,o,base.across,review)
		const result=trial.results.find(q=>q.bars.join()===t.bars.join())
		trials.push({review,result,assumptions:trial.assumptions,unit:trial.unit})
	}
	fs.writeFileSync(out+page+'.json',JSON.stringify({trials,conditional:true,reconstructed:false}))
}
