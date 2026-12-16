'use strict'
const fs=require('node:fs')
const {pages}=require('../data/muscima-pp/splits.json').waves.v1
const {source,dir}=require('./score-source')
const {local}=require('./score-local')
for(const page of pages){
	const {relations}=JSON.parse(fs.readFileSync(source+'/'+page+'.json'))
	const m=JSON.parse(fs.readFileSync(dir+page+'.fill.json'))
	const model=local(relations,m)
	fs.writeFileSync(dir+page+'.local.json',JSON.stringify(model))
	console.log(page,model.sides.length,model.blocked.length,model.uniform.length,model.uniform.filter(t=>!t.ticks.length).length)
}
