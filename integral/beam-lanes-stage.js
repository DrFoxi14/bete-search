'use strict'
const fs=require('fs')
const {pages}=require('../data/muscima-pp/splits.json').waves.v1
const {decodeGray}=require('../tools/muscima/png')
const {index}=require('./cross-index')
const {lanes}=require('./beam-lanes')
const dir='data/int-results/integral-beam-lanes'
fs.mkdirSync(dir,{recursive:true})
for(const page of pages){
	const base='data/int-results/integral-beam-turn/'+page
	const input=JSON.parse(fs.readFileSync(base+'.json','utf8')),ctx=index(input),{r,g}=ctx
	const changes=lanes(ctx,decodeGray('data/muscima-pp/images/'+page+'.png'))
	for(const c of changes){
		const conflicts=r.ownershipConflicts||[]
		const stem=1+Math.max(0,...r.stems.map(s=>s.id),...conflicts.flatMap(t=>t.stems))
		const head=1+Math.max(0,...r.heads.map(h=>h.id),...conflicts.map(t=>t.head))
		const beamId=1+Math.max(0,...r.beams.map(b=>b.id))
		const staff=c.staff,bar=r.beams.find(b=>b.id===c.bar),{extra,members,tips}=c.bridge
		const group=r.beamGroups.find(ids=>ids.includes(c.anchor))
		const {x,y}=g.nodes[c.center],{x:x1,y:y1}=g.nodes[c.start],{x:x2,y:y2}=g.nodes[c.tip]
		r.heads.push({id:head,x,y,staff,stems:[stem],size:[0,0],duration:null,hypothesis:true,alternatives:[{fill:'unresolved'}]})
		r.stems.push({id:stem,lineId:c.line,lineIds:[c.line],staff,x1,y1,x2,y2,headPoint:[x1,y1],freePoint:[x2,y2],
			heads:[head],beams:[c.bar],beamCount:1,hypothesis:true,alternatives:[]})
		r.links.headStem.push({stemId:stem,headId:head,contact:'branch',hypothesis:true})
		r.links.beamStem.push({stemId:stem,beamId:c.bar,contact:'joint',hypothesis:true})
		group.push(stem)
		r.beams[r.beams.indexOf(bar)]={...bar,lineIds:[bar.lineId],stems:[...bar.stems,stem],hypothesis:true}
		const [a,b]=tips.map(i=>g.nodes[i])
		r.beams.push({id:beamId,lineId:extra,lineIds:[extra],x1:a.x,y1:a.y,x2:b.x,y2:b.y,stems:members,hypothesis:true})
		for(const id of members){
			r.stems.find(s=>s.id===id).beams.push(beamId)
			r.links.beamStem.push({stemId:id,beamId,contact:'joint',hypothesis:true})
		}
		r.signals.push({kind:'grindă-ambiguă',heads:[head],stems:[stem,...members],proof:c,prior:bar,hypothesis:true,
			note:'Trasee independente la capetele tijelor. Continuitatea prin rândul comun și legătura cu noul cap rămân ipoteze.'})
	}
	fs.copyFileSync(base+'.meta.json',dir+'/'+page+'.meta.json')
	fs.writeFileSync(dir+'/'+page+'.json',JSON.stringify(input))
}
