'use strict'
const fs=require('node:fs')
const {pages}=require('../data/muscima-pp/splits.json').waves.v1
const {decodeGray}=require('../tools/muscima/png')
const {paths}=require('./pen-shaft-path')
const root='data/int-results/',out=root+'integral-pen-shaft-path/'
fs.mkdirSync(out,{recursive:true})
for(const page of pages){
	const base=root+'integral-pen-tip-carrier/'+page
	const input=JSON.parse(fs.readFileSync(base+'.json'))
	const im=decodeGray('data/muscima-pp/images/'+page+'.png')
	const stems=new Map(input.relations.stems.map(s=>[s.id,s]))
	for(const p of paths(input,im))stems.get(p.stem).inkPath=p
	fs.copyFileSync(base+'.meta.json',out+page+'.meta.json')
	fs.writeFileSync(out+page+'.json',JSON.stringify(input))
}
