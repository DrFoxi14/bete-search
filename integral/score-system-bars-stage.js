'use strict'
const fs=require('node:fs')
const {pages}=require('../data/muscima-pp/splits.json').waves.v1
const {decodeGray}=require('../tools/muscima/png')
const {source,dir}=require('./score-source')
const {systemBars}=require('./score-system-bars')
for(const page of pages){
	const input=JSON.parse(fs.readFileSync(source+'/'+page+'.json'))
	const m=JSON.parse(fs.readFileSync(dir+page+'.fill.json'))
	const im=decodeGray('data/muscima-pp/images/'+page+'.png')
	const result=systemBars(input,im,m)
	fs.writeFileSync(dir+page+'.systemBars.json',JSON.stringify(result))
}
