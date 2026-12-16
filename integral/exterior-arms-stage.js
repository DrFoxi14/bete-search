'use strict'
const fs=require('fs')
const {pages}=require('../data/muscima-pp/splits.json').waves.v1
const {decodeGray}=require('../tools/muscima/png')
const {index}=require('./cross-index')
const {prior,name,detect}=require('./beam-stages').select('exterior-arms')
const root='data/int-results/integral-',dir=root+name
fs.mkdirSync(dir,{recursive:true})
for(const page of pages){
	const base=root+prior+'/'+page
	const input=JSON.parse(fs.readFileSync(base+'.json','utf8')),ctx=index(input),{r,g}=ctx
	const im=decodeGray('data/muscima-pp/images/'+page+'.png')
	for(const p of detect(ctx,im)){
		const s=r.stems.find(s=>s.id===p.stem),id=1+Math.max(...r.heads.map(h=>h.id))
		const pts=p.body.flatMap(i=>g.edges.find(e=>e.id===i).points)
		const samples=[...new Set(pts.map(([x,y])=>Math.round(x)+im.width*Math.round(y)))].sort((a,b)=>a-b)
		const xs=samples.map(i=>i%im.width),ys=samples.map(i=>Math.floor(i/im.width))
		const mean=a=>a.reduce((n,k)=>n+k,0)/a.length
		const extent=a=>(Math.max(...a)-Math.min(...a)+1)/r.frame.S
		const before=structuredClone(s)
		r.heads.push({id,x:mean(xs),y:mean(ys),size:[extent(xs),extent(ys)],staff:s.staff,stems:[s.id],
			hypothesis:true,duration:null,alternatives:[{fill:'unresolved'}]})
		s.heads.push(id)
		s.branchContacts=[...(s.branchContacts||[]),{head:id,node:p.root}]
		r.links.headStem.push({stemId:s.id,headId:id,contact:name,hypothesis:true})
		r.signals.push({kind:'ramură-de-acord',heads:[id],stems:[s.id],before,proof:p,hypothesis:true,
			note:'Ramură pe traseul unei tije cu grindă exterioară. Umplerea depinde de lectura grupului.'})
	}
	fs.copyFileSync(base+'.meta.json',dir+'/'+page+'.meta.json')
	fs.writeFileSync(dir+'/'+page+'.json',JSON.stringify(input))
}
