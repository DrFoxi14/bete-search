'use strict'
const fs=require('node:fs')
const {pages}=require('../data/muscima-pp/splits.json').waves.v1
const {dir}=require('./score-source')
const {evidence}=require('./score-evidence')
for(const page of pages){
	const read=s=>JSON.parse(fs.readFileSync(dir+page+s+'.json','utf8'))
	const result=evidence(read(''),read('.fill'))
	fs.writeFileSync(dir+page+'.evidence.json',JSON.stringify(result))
}
