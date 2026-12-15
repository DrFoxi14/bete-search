'use strict'
const fs=require('fs')
const {pages}=require('../data/muscima-pp/splits.json').waves.v1
const {decodeGray}=require('../tools/muscima/png')
const {index}=require('./cross-index')
const {junctions}=require('./beam-junction')
const dir='data/int-results/integral-beam-junction'
fs.mkdirSync(dir,{recursive:true})
for(const page of pages){
	const base='data/int-results/integral-flag-cross/'+page
	const input=JSON.parse(fs.readFileSync(base+'.json','utf8')),ctx=index(input),{r,g}=ctx
	const changes=junctions(ctx,decodeGray('data/muscima-pp/images/'+page+'.png'))
	for(const c of changes){
		const conflicts=r.ownershipConflicts||[]
		const stem=1+Math.max(0,...r.stems.map(s=>s.id),...conflicts.flatMap(t=>t.stems))
		const head=1+Math.max(0,...r.heads.map(h=>h.id),...conflicts.map(t=>t.head))
		const main=1+Math.max(0,...r.beams.map(b=>b.id)),short=main+1
		const {staff,anchor,peer,keep,retire}=c
		const s=r.stems.find(t=>t.id===anchor),outer=r.stems.find(t=>t.id===peer)
		const heads=[keep,head,outer.heads[0]],stems=[anchor,stem,peer]
		const old=r.signals.filter(t=>t.heads?.includes(retire))
		const prior={flag:old.find(t=>t.kind==='steag-ambiguu'),signals:old,stems:[s,outer],
			heads:r.heads.filter(h=>h.id===retire||heads.includes(h.id)),links:r.links.headStem.filter(a=>a.headId===retire)}
		r.signals=r.signals.filter(t=>!old.includes(t))
		r.links.headStem=r.links.headStem.filter(a=>a.headId!==retire)
		r.unexplained=r.unexplained.map(t=>t.touches?.heads?.includes(retire)?
			{...t,touches:{...t.touches,heads:t.touches.heads.filter(i=>i!==retire)}}:t)
		r.heads=r.heads.filter(h=>h.id!==retire).map(h=>heads.includes(h.id)?{...h,duration:null}:h)
		const [x,y]=c.position,{x:x1,y:y1}=g.nodes[c.start],{x:x2,y:y2}=g.nodes[c.tip]
		r.heads.push({id:head,x,y,lineId:c.head,staff,stems:[stem],size:[0,0],duration:null,hypothesis:true,alternatives:[{fill:'unresolved'}]})
		r.links.headStem.push({headId:head,stemId:stem,contact:'detached',hypothesis:true})
		const both=[main,short]
		r.stems[r.stems.indexOf(s)]={...s,heads:[keep],headPoint:s.freePoint,freePoint:s.headPoint,
			dir:s.dir==='sus'?'jos':'sus',beams:both,beamCount:2,hypothesis:true,alternatives:s.alternatives.filter(a=>a.source!=='steag')}
		r.stems[r.stems.indexOf(outer)]={...outer,beams:[main],beamCount:1,hypothesis:true}
		r.stems.push({id:stem,lineId:c.line,lineIds:[c.line],staff,x1,y1,x2,y2,headPoint:[x1,y1],freePoint:[x2,y2],
			heads:[head],beams:both,beamCount:2,hypothesis:true,alternatives:[]})
		c.bars=[{line:c.main,members:[0,1,2],detached:2},{line:c.short,members:[0,1]}]
		for(const [i,bar] of c.bars.entries()){
			const id=both[i],ss=bar.members.map(j=>stems[j])
			const pts=ctx.raw.get(bar.line).points,[x1,y1]=pts[0],[x2,y2]=pts.at(-1)
			r.beams.push({id,lineId:bar.line,lineIds:[bar.line],edges:i?[c.bridge]:c.rail,x1,y1,x2,y2,stems:ss,hypothesis:true})
			for(const j of bar.members)r.links.beamStem.push({stemId:stems[j],beamId:id,contact:j===bar.detached?'detached':'joint',hypothesis:true})
		}
		r.beamGroups.push(stems)
		r.signals.push({kind:'grindă-ambiguă',heads,stems,proof:c,prior,hypothesis:true,
			note:'Ipoteza de grup înlocuiește un cap la joncțiune. Contactul exterior este separat. Citirea anterioară și duratele rămân deschise.'})
	}
	fs.copyFileSync(base+'.meta.json',dir+'/'+page+'.meta.json')
	fs.writeFileSync(dir+'/'+page+'.json',JSON.stringify(input))
}
