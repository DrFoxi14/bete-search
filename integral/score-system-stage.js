'use strict'
const fs=require('node:fs')
const {pages}=require('../data/muscima-pp/splits.json').waves.v1
const {resolve,models}=require('./score-system')
const dir='data/int-results/score-system'
fs.mkdirSync(dir,{recursive:true})
for(const page of pages){
	const input=JSON.parse(fs.readFileSync('data/int-results/integral-ledger-fragments/'+page+'.json','utf8'))
	for(const {suffix,allowUnlinked,reviewFill} of models){
		const m=resolve(input,allowUnlinked,reviewFill)
		console.log(page,suffix,m.vars.length,m.open.length,m.spans.length,m.rows.filter(t=>t.kind==='synchrony').length,m.components.filter(t=>!t.witnesses.length).length)
		fs.writeFileSync(dir+'/'+page+suffix+'.json',JSON.stringify(m,(_,v)=>typeof v==='bigint'?String(v):v))
	}
}
