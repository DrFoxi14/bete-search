'use strict'
const fs=require('node:fs')
const {pages}=require('../data/muscima-pp/splits.json').waves.v1
const {dir,source}=require('./score-source')
const {review}=require('./score-note-context')
for(const page of pages){
	const read=k=>JSON.parse(fs.readFileSync(dir+page+'.'+k+'.json'))
	const input=JSON.parse(fs.readFileSync(source+'/'+page+'.json'))
	const result=review(input,read('evidence'),read('fill'),read('voices'))
	fs.writeFileSync(dir+page+'.note-context.json',JSON.stringify(result))
}
