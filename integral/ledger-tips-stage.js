'use strict'
const fs=require('fs')
const assert=require('assert/strict')
const {pages}=require('../data/muscima-pp/splits.json').waves.v1
const {decodeGray}=require('../tools/muscima/png')
const {index}=require('./cross-index')
const {prior,name,detect}=require('./beam-stages').select('ledger-tips')
const root='data/int-results/integral-',dir=root+name
fs.mkdirSync(dir,{recursive:true})
for(const page of pages){
	const base=root+prior+'/'+page
	const input=JSON.parse(fs.readFileSync(base+'.json','utf8')),ctx=index(input),{r}=ctx
	const im=decodeGray('data/muscima-pp/images/'+page+'.png')
	for(const proof of detect(ctx,im)){
		const i=r.signals.findIndex(t=>t.kind==='punct-ambiguu'&&t.heads.includes(proof.head)&&
			t.items.every(q=>q.kind==='trăsătură'&&proof.arms.includes(q.id)))
		assert(i>=0)
		const before=r.signals[i]
		if(proof.split){
			before.inkPartition=proof
			continue
		}
		r.signals[i]={kind:'capăt-de-linie-ambiguu',heads:before.heads,stems:before.stems,items:before.items,
			hypothesis:true,proof,before,note:'Ramuri terminale ale liniei suplimentare. Nu există un punct separat demonstrat. Durata rămâne deschisă.'}
	}
	fs.copyFileSync(base+'.meta.json',dir+'/'+page+'.meta.json')
	fs.writeFileSync(dir+'/'+page+'.json',JSON.stringify(input))
}
