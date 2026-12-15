'use strict'
const fs=require('fs')
const {pages}=require('../data/muscima-pp/splits.json').waves.v1
const {projection}=require('./rhythm-graph')
const dir='data/int-results/integral-rhythm'
fs.mkdirSync(dir,{recursive:true})
const read=file=>JSON.parse(fs.readFileSync(file,'utf8'))
for(const page of pages){
	const base=read('data/muscima-pp/out/D5/'+page+'.json')
	const current=read('data/int-results/integral-incidence/'+page+'.json')
	fs.writeFileSync(dir+'/'+page+'.json',JSON.stringify(projection(base.relations,current.relations),null,'\t'))
}
