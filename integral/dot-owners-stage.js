'use strict'
const fs=require('fs')
const assert=require('assert/strict')
const {pages}=require('../data/muscima-pp/splits.json').waves.v1
const {decodeGray}=require('../tools/muscima/png')
const {index}=require('./cross-index')
const {prior,name,detect}=require('./beam-stages').select('dot-owners')
const root='data/int-results/integral-',dir=root+name
fs.mkdirSync(dir,{recursive:true})
for(const page of pages){
	const base=root+prior+'/'+page
	const input=JSON.parse(fs.readFileSync(base+'.json','utf8')),ctx=index(input),{r}=ctx
	const im=decodeGray('data/muscima-pp/images/'+page+'.png')
	for(const {stem,links} of detect(ctx,im)){
		const targets=r.signals.filter(t=>t.kind==='punct-ambiguu'&&t.stems?.includes(stem)&&
			links.every(p=>t.heads?.includes(p.head)&&t.items?.some(i=>i.kind==='masă'&&i.id===p.mass)))
		assert.equal(targets.length,1)
		assert(!targets[0].assignments)
		targets[0].assignments=links
	}
	fs.copyFileSync(base+'.meta.json',dir+'/'+page+'.meta.json')
	fs.writeFileSync(dir+'/'+page+'.json',JSON.stringify(input))
}
