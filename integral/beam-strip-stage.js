'use strict'
const fs=require('fs')
const {pages}=require('../data/muscima-pp/splits.json').waves.v1
const {decodeGray}=require('../tools/muscima/png')
const {index}=require('./cross-index')
const {strips}=require('./beam-strip')
const dir='data/int-results/integral-beam-strip'
fs.mkdirSync(dir,{recursive:true})
for(const page of pages){
	const base='data/int-results/integral-beam-border/'+page
	const input=JSON.parse(fs.readFileSync(base+'.json','utf8')),ctx=index(input),{r,g}=ctx
	const changes=strips(ctx,decodeGray('data/muscima-pp/images/'+page+'.png'))
	for(const c of changes){
		const conflicts=r.ownershipConflicts||[]
		const stem=1+Math.max(0,...r.stems.map(s=>s.id),...conflicts.flatMap(t=>t.stems))
		const head=1+Math.max(0,...r.heads.map(h=>h.id),...conflicts.map(t=>t.head))
		const staff=c.staff,heads=[],stems=[]
		for(const bar of c.bars){
			const beamId=1+Math.max(0,...r.beams.map(b=>b.id))
			const members=bar.members.map(i=>stem+i)
			const raw=ctx.raw.get(bar.line).points
			const [x1,y1]=raw[0],[x2,y2]=raw.at(-1)
			r.beams.push({id:beamId,lineId:bar.line,lineIds:[bar.line],x1,y1,x2,y2,stems:members,hypothesis:true,open:bar.detached!==undefined})
			r.beamGroups.push(members)
			for(const i of bar.members){
				const p=c.parts[i],sid=stem+i,id=head+i
				const {x,y}=g.nodes[p.center],{x:x1,y:y1}=g.nodes[p.start],{x:x2,y:y2}=g.nodes[p.tip]
				r.heads.push({id,x,y,lineId:p.head,staff,stems:[sid],size:[0,0],duration:null,hypothesis:true,alternatives:[{fill:'unresolved'}]})
				r.stems.push({id:sid,lineId:p.line,lineIds:[p.line],staff,x1,y1,x2,y2,headPoint:[x1,y1],freePoint:[x2,y2],
					heads:[id],beams:[beamId],beamCount:1,hypothesis:true,alternatives:[]})
				r.links.headStem.push({headId:id,stemId:sid,contact:'detached',hypothesis:true})
				r.links.beamStem.push({stemId:sid,beamId,contact:i===bar.detached?'detached':'joint',hypothesis:true})
				heads[i]=id
				stems[i]=sid
			}
		}
		r.signals.push({kind:'grindă-ambiguă',heads,stems,proof:c,hypothesis:true,
			note:'Asociere prin ordinea ramurilor între aceleași limite. Capetele sunt separate de tije. Incidențele întrerupte se păstrează explicit.'})
	}
	fs.copyFileSync(base+'.meta.json',dir+'/'+page+'.meta.json')
	fs.writeFileSync(dir+'/'+page+'.json',JSON.stringify(input))
}
