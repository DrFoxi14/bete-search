'use strict'
const fs=require('fs')
const {pages}=require('../data/muscima-pp/splits.json').waves.v1
const {decodeGray}=require('../tools/muscima/png')
const {index}=require('./cross-index')
const {prior,name,detect}=require('./beam-stages').select('chord-mass-chain')
const root='data/int-results/integral-',dir=root+name
fs.mkdirSync(dir,{recursive:true})
for(const page of pages){
	const base=root+prior+'/'+page
	const input=JSON.parse(fs.readFileSync(base+'.json','utf8')),ctx=index(input),{g,r}=ctx
	const im=decodeGray('data/muscima-pp/images/'+page+'.png')
	for(const c of detect(ctx,im)){
		const stems=[...r.stems.entries()].filter(([,s])=>[c.stem,c.retired].includes(s.id))
		const heads=r.heads.filter(h=>c.heads.includes(h.id))
		const i=r.signals.findIndex(t=>t.kind==='sens-tijă-nedecis'&&t.stems.includes(c.retired))
		const before=structuredClone({stems,heads,signal:r.signals[i]})
		const stem=r.stems.find(s=>s.id===c.stem),end=g.nodes[c.end]
		r.stems=r.stems.filter(s=>s.id!==c.retired)
		Object.assign(stem,{heads:c.heads,edges:c.shaft,headPoint:[end.x,end.y],hypothesis:true,
			composite:{mass:c.mass,entry:c.entry,exit:c.exit,extent:{x1:stem.freePoint[0],y1:stem.freePoint[1],x2:end.x,y2:end.y}}})
		for(const h of heads){
			h.duration=null
			h.hypothesis=true
			if(h.id===c.heads[1])h.stems.push(stem.id)
		}
		r.links.headStem.push({stemId:stem.id,headId:c.heads[1],hypothesis:true,contact:name})
		r.signals[i]={kind:'cap-sau-acord',heads:c.heads,stems:[stem.id],before,proof:c,hypothesis:true,
			note:'Traseu comun prin prima masă până la a doua. Celelalte tije și umplerea rămân ambigue. Duratele sunt deschise.'}
	}
	fs.copyFileSync(base+'.meta.json',dir+'/'+page+'.meta.json')
	fs.writeFileSync(dir+'/'+page+'.json',JSON.stringify(input))
}
