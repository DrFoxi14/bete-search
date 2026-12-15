'use strict'
const fs=require('fs')
const {pages}=require('../data/muscima-pp/splits.json').waves.v1
const {projection}=require('./rhythm-graph')
const partition=process.argv.includes('--partition')
const source='data/int-results/integral-'+(partition?'partition':'incidence')
const suffix=partition?'-partition':''
const dir='data/int-results/integral-rhythm'+suffix
fs.mkdirSync(dir,{recursive:true})
const read=file=>JSON.parse(fs.readFileSync(file,'utf8'))
for(const page of pages){
	const base=read('data/muscima-pp/out/D5/'+page+'.json')
	const current=read(source+'/'+page+'.json')
	fs.writeFileSync(dir+'/'+page+'.json',JSON.stringify(projection(base.relations,current.relations),null,'\t'))
}
