'use strict'
const fs=require('node:fs')
const {pages}=require('../data/muscima-pp/splits.json').waves.v1
const {dir}=require('./score-source')
const {ordered}=require('./score-ordered')
for(const page of pages){
	const read=s=>JSON.parse(fs.readFileSync(dir+page+'.'+s+'.json'))
	const result=ordered(read('fill'),read('voices'))
	fs.writeFileSync(dir+page+'.ordered.json',JSON.stringify(result))
}
