'use strict'
const fs=require('fs')
const {pages}=require('../data/muscima-pp/splits.json').waves.v1
const {decodeGray}=require('../tools/muscima/png')
const {index}=require('./cross-index')
const {rings}=require('./return-ring')
const dir='data/int-results/integral-return'
fs.mkdirSync(dir,{recursive:true})
for(const page of pages){
	const base='data/int-results/integral-fork/'+page
	const input=JSON.parse(fs.readFileSync(base+'.json','utf8')),ctx=index(input),{r,g,raw}=ctx
	const changes=rings(ctx,decodeGray('data/muscima-pp/images/'+page+'.png'))
	for(const c of changes){
		const conflicts=r.ownershipConflicts
		c.head=1+Math.max(...r.heads.map(h=>h.id),...conflicts.map(t=>t.head))
		c.stem=1+Math.max(...r.stems.map(s=>s.id),...conflicts.flatMap(t=>t.stems))
		const pts=raw.get(c.witness).points
		const [x,y]=pts[Math.floor(pts.length/2)]
		const {x:x1,y:y1}=g.nodes[c.root],{x:x2,y:y2}=g.nodes[c.tip]
		r.heads.push({id:c.head,x,y,lineId:c.witness,staff:c.staff,stems:[c.stem],size:[0,0],
			alternatives:[{fill:'unresolved'}],hypothesis:true,duration:null})
		r.stems.push({id:c.stem,lineId:c.line,lineIds:[c.line],staff:c.staff,heads:[c.head],
			x1,y1,x2,y2,headPoint:[x1,y1],freePoint:[x2,y2],beams:[],beamCount:0,alternatives:[],hypothesis:true})
		r.links.headStem.push({stemId:c.stem,headId:c.head,contact:'ring',hypothesis:true})
		r.signals.push({kind:'contur-ambiguu',heads:[c.head],stems:[c.stem],faces:[c.face],
			conflict:c.conflict,hypothesis:true})
		const claimed=new Set([...c.loop,c.chord,...c.route])
		c.prior=[]
		for(const u of r.unexplained)if(u.edges?.some(i=>claimed.has(i))){
			c.prior.push(structuredClone(u))
			u.edges=u.edges.filter(i=>!claimed.has(i))
		}
		r.unexplained=r.unexplained.filter(u=>!c.prior.some(t=>t.id===u.id&&t.kind===u.kind)||u.edges.length)
	}
	fs.copyFileSync(base+'.meta.json',dir+'/'+page+'.meta.json')
	fs.writeFileSync(dir+'/'+page+'.json',JSON.stringify(input))
	fs.writeFileSync(dir+'/'+page+'.changes.json',JSON.stringify(changes))
}
