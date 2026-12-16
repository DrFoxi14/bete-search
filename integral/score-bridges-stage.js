'use strict'
const fs=require('node:fs')
const {pages}=require('../data/muscima-pp/splits.json').waves.v1
const {dir,source}=require('./score-source')
const {groups}=require('./score-bridges')
const read=p=>JSON.parse(fs.readFileSync(p+'.json','utf8'))
for(const page of pages){
	const {relations}=read(source+'/'+page)
	const events=read(dir+page+'.evidence')
	const bridges=groups(relations,events)
	fs.writeFileSync(dir+page+'.bridges.json',JSON.stringify(bridges))
}
