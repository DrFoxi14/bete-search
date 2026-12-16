'use strict'
const fs=require('fs')
const {pages}=require('../data/muscima-pp/splits.json').waves.v1
const {decodeGray}=require('../tools/muscima/png')
const {index}=require('./cross-index')
const {prior,name,detect}=require('./beam-stages').select('ledger-cross')
const root='data/int-results/integral-',dir=root+name
fs.mkdirSync(dir,{recursive:true})
for(const page of pages){
	const base=root+prior+'/'+page
	const input=JSON.parse(fs.readFileSync(base+'.json','utf8')),ctx=index(input),{r}=ctx
	const im=decodeGray('data/muscima-pp/images/'+page+'.png')
	for(const proof of detect(ctx,im)){
		const before=r.signals[proof.signal]
		r.signals[proof.signal]={kind:'contact-ambiguu',before,proof,
			heads:[...before.heads,proof.head],stems:[...new Set([...before.stems,proof.stem])],
			items:before.items,readings:['punct în contact','dublu diez','alt semn'],
			note:'Trăsăturile ating linia suplimentară a altui cap. Proprietarul și interpretarea rămân deschise.'}
	}
	fs.copyFileSync(base+'.meta.json',dir+'/'+page+'.meta.json')
	fs.writeFileSync(dir+'/'+page+'.json',JSON.stringify(input))
}
