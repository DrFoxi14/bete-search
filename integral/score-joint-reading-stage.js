'use strict'
const fs=require('node:fs')
const {pages}=require('../data/muscima-pp/splits.json').waves.v1
const {dir}=require('./score-source')
const {joint}=require('./score-joint-reading')
for(const page of pages){
	const read=k=>JSON.parse(fs.readFileSync(dir+page+'.'+k+'.json'))
	const result=joint(read('fill'),read('voices'),read('ordered'))
	fs.writeFileSync(dir+page+'.joint.json',JSON.stringify(result))
}
