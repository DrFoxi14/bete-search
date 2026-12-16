'use strict'
const fs=require('fs')
const {pages}=require('../data/muscima-pp/splits.json').waves.v1
const {decodeGray}=require('../tools/muscima/png')
const {index}=require('./cross-index')
const {closure}=require('./bridge-closure')
const {projection}=require('./rhythm-graph')
const {source,suffix}=require('./rhythm-input')
const {joint}=require('./joint-rhythm')
const dir='data/int-results/joint-rhythm'+suffix
fs.mkdirSync(dir,{recursive:true})
for(const page of pages){
	const input=JSON.parse(fs.readFileSync(source+'/'+page+'.json','utf8')),ctx=index(input),{r}=ctx
	const im=decodeGray('data/muscima-pp/images/'+page+'.png'),closures=new Map()
	for(const t of r.signals){
		const proof=closure(ctx,im,t)
		if(proof)closures.set(t,proof)
	}
	const {groups}=projection({stems:[],beams:[]},r,closures)
	const readings=groups.map(g=>joint(r,g)).filter(Boolean)
	fs.writeFileSync(dir+'/'+page+'.json',JSON.stringify(readings,null,'\t'))
}
