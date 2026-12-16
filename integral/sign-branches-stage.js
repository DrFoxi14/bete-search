'use strict'
const fs=require('fs')
const {pages}=require('../data/muscima-pp/splits.json').waves.v1
const {decodeGray}=require('../tools/muscima/png')
const {index}=require('./cross-index')
const {prior,name,detect}=require('./beam-stages').select('sign-branches')
const root='data/int-results/integral-',dir=root+name
fs.mkdirSync(dir,{recursive:true})
for(const page of pages){
	const base=root+prior+'/'+page
	const input=JSON.parse(fs.readFileSync(base+'.json','utf8')),ctx=index(input),{r}=ctx
	const im=decodeGray('data/muscima-pp/images/'+page+'.png')
	for(const c of detect(ctx,im)){
		const mark=r.symbols.find(t=>t.id===c.symbol)
		const link=r.links.accidentalHead.find(t=>t.symbol===c.symbol)
		const before={mark:{...mark},readings:link?.readings}
		Object.assign(mark,{kind:c.kind,hypothesis:true,branchProof:{before,c},note:'Ipoteză din ramurile circuitului de cerneală. Înălțimea rămâne neconfirmată.'})
		if(link)link.readings=[c.kind]
	}
	fs.copyFileSync(base+'.meta.json',dir+'/'+page+'.meta.json')
	fs.writeFileSync(dir+'/'+page+'.json',JSON.stringify(input))
}
