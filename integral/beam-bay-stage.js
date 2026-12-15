'use strict'
const fs=require('fs')
const {pages}=require('../data/muscima-pp/splits.json').waves.v1
const {decodeGray}=require('../tools/muscima/png')
const {index}=require('./cross-index')
const {bays}=require('./beam-bay')
const dir='data/int-results/integral-beam-bay'
fs.mkdirSync(dir,{recursive:true})
for(const page of pages){
	const base='data/int-results/integral-beam-strip/'+page
	const input=JSON.parse(fs.readFileSync(base+'.json','utf8')),ctx=index(input),{r,g}=ctx
	const changes=bays(ctx,decodeGray('data/muscima-pp/images/'+page+'.png'))
	for(const c of changes){
		const conflicts=r.ownershipConflicts||[]
		const stem=1+Math.max(0,...r.stems.map(s=>s.id),...conflicts.flatMap(t=>t.stems))
		const head=1+Math.max(0,...r.heads.map(h=>h.id),...conflicts.map(t=>t.head))
		const staff=c.staff,heads=[head,c.heads.existing??head+1],stems=[stem,c.anchor??stem+1]
		const main=1+Math.max(0,...r.beams.map(b=>b.id)),stub=main+1
		function add(i,mass,start,end,lineIds,beams){
			const {x,y}=g.masses.find(m=>m.id===mass)
			const {x:x1,y:y1}=g.nodes[start],{x:x2,y:y2}=g.nodes[end]
			r.heads.push({id:heads[i],x,y,staff,stems:[stems[i]],size:[0,0],duration:null,hypothesis:true,alternatives:[{fill:'unresolved'}]})
			r.stems.push({id:stems[i],lineId:lineIds[0],lineIds,staff,x1,y1,x2,y2,headPoint:[x1,y1],freePoint:[x2,y2],
				heads:[heads[i]],beams,beamCount:beams.length,hypothesis:true,alternatives:[]})
			r.links.headStem.push({stemId:stems[i],headId:heads[i],contact:'detached',hypothesis:true})
		}
		add(0,c.heads.mass,c.start,c.x,[c.line],[main])
		let prior
		if(c.anchor!==undefined){
			const s=r.stems.find(s=>s.id===c.anchor),h=r.heads.find(h=>h.id===c.heads.existing)
			const flag=r.signals.find(t=>t.kind==='steag-ambiguu'&&t.stems?.includes(s.id))
			prior={stem:s,head:h,flag}
			r.signals=r.signals.filter(t=>t!==flag)
			r.heads[r.heads.indexOf(h)]={...h,duration:null}
			r.stems[r.stems.indexOf(s)]={...s,beams:[main,stub],beamCount:2,hypothesis:true}
		}else add(1,c.heads.peer,c.b,c.z,[c.peer,c.extension],[main,stub])
		for(const [id,line,members] of [[main,c.main,stems],[stub,c.stub.line,[stems[1]]]]){
			const pts=ctx.raw.get(line).points,[x1,y1]=pts[0],[x2,y2]=pts.at(-1)
			r.beams.push({id,lineId:line,lineIds:[line],x1,y1,x2,y2,stems:members,hypothesis:true})
			for(const stemId of members)r.links.beamStem.push({beamId:id,stemId,contact:c.detached&&stemId===stem?'detached':'joint',hypothesis:true})
		}
		r.beamGroups.push(stems)
		r.signals.push({kind:'grindă-ambiguă',heads,stems,proof:c,prior,hypothesis:true,
			note:'Pereche cu ramură de grindă întoarsă și cap separat. Duratele rămân deschise.'})
		r.signals.push({kind:'punct-ambiguu',heads:[head],stems:[stem],dots:1,items:[{kind:'masă',id:c.heads.dot}],
			hypothesis:true,readings:['fără punct','un punct'],note:'Componentă izolată în același spațiu după primul cap.'})
	}
	fs.copyFileSync(base+'.meta.json',dir+'/'+page+'.meta.json')
	fs.writeFileSync(dir+'/'+page+'.json',JSON.stringify(input))
}
