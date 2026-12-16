'use strict'
const fs=require('fs')
const {pages}=require('../data/muscima-pp/splits.json').waves.v1
const {decodeGray}=require('../tools/muscima/png')
const {index}=require('./cross-index')
const {extend}=require('./fill-chords')
const root='data/int-results/',dir=root+'integral-rhythm-fill-chords'
fs.mkdirSync(dir,{recursive:true})
const read=file=>JSON.parse(fs.readFileSync(file,'utf8'))
for(const page of pages){
	const input=read(root+'integral-repeat-pairs/'+page+'.json')
	const prior=read(root+'integral-rhythm-repeat-pairs/'+page+'.json')
	const im=decodeGray('data/muscima-pp/images/'+page+'.png')
	const result=extend(index(input),im,prior)
	fs.writeFileSync(dir+'/'+page+'.json',JSON.stringify(result,null,'\t'))
}
