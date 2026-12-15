'use strict'
const {execFileSync}=require('child_process')
const fs=require('fs')
const {decodeGray}=require('../tools/muscima/png')
const {pages}=require('../data/muscima-pp/splits.json').waves.v1
const dir='data/int-results'
fs.mkdirSync(dir,{recursive:true})
for(const p of pages){
	const im=decodeGray('data/muscima-pp/images/'+p+'.png')
	const out=execFileSync('./data/integral',[im.width,im.height],{input:im.v,maxBuffer:im.v.length*16})
	fs.writeFileSync(dir+'/'+p+'.json',out)
}
