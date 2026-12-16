'use strict'
const fs=require('fs')
const {pages}=require('../data/muscima-pp/splits.json').waves.v1
const {decodeGray}=require('../tools/muscima/png')
const {index}=require('./cross-index')
const {prior,name,detect}=require('./beam-stages').select('gap-owner')
const root='data/int-results/integral-',dir=root+name
fs.mkdirSync(dir,{recursive:true})
for(const page of pages){
	const base=root+prior+'/'+page
	const input=JSON.parse(fs.readFileSync(base+'.json','utf8')),ctx=index(input),{r}=ctx
	const im=decodeGray('data/muscima-pp/images/'+page+'.png')
	for(const c of detect(ctx,im)){
		const stem=r.stems.find(t=>t.id===c.stem),head=r.heads.find(t=>t.id===c.detached)
		const index=r.links.headStem.findIndex(t=>t.stemId===stem.id&&t.headId===head.id)
		const [link]=r.links.headStem.splice(index,1)
		const before={stem:{...stem},head:{...head},link,index,signals:[]}
		for(const [i,t] of r.signals.entries()){
			if(t.heads?.length!==1||t.heads[0]!==head.id||t.stems?.length!==1||t.stems[0]!==stem.id)continue
			if(!['tijă-curată-gol','cap-prin-gol','punct-ambiguu'].includes(t.kind))continue
			before.signals.push({i,t})
			r.signals[i]=t.kind==='punct-ambiguu'?{...t,stems:[],hypothesis:true}:
				{kind:'cap-fără-tijă-confirmată',heads:[head.id],stems:[],hypothesis:true}
		}
		// The separate head remains visible. Its former duration depended on this stem.
		Object.assign(head,{stems:[],duration:null,hypothesis:true})
		Object.assign(stem,{heads:[c.direct],headPoint:stem.freePoint,freePoint:stem.headPoint,
			dir:({sus:'jos',jos:'sus'})[stem.dir]??null,hypothesis:true})
		r.signals.push({kind:'contact-prin-gol',stems:[stem.id],heads:[c.direct,c.detached],proof:c,before,hypothesis:true,
			note:'Traseul continuu ajunge la un singur cap. Legătura peste hârtie și durata capului izolat rămân nedecise.'})
	}
	fs.copyFileSync(base+'.meta.json',dir+'/'+page+'.meta.json')
	fs.writeFileSync(dir+'/'+page+'.json',JSON.stringify(input))
}
