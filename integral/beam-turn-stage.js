'use strict'
const fs=require('fs')
const {pages}=require('../data/muscima-pp/splits.json').waves.v1
const {decodeGray}=require('../tools/muscima/png')
const {index}=require('./cross-index')
const {turns}=require('./beam-turn')
const dir='data/int-results/integral-beam-turn'
fs.mkdirSync(dir,{recursive:true})
for(const page of pages){
	const base='data/int-results/integral-beam-interior/'+page
	const input=JSON.parse(fs.readFileSync(base+'.json','utf8')),ctx=index(input),{r,g}=ctx
	const changes=turns(ctx,decodeGray('data/muscima-pp/images/'+page+'.png'))
	for(const c of changes){
		const conflicts=r.ownershipConflicts||[]
		let stem=1+Math.max(0,...r.stems.map(s=>s.id),...conflicts.flatMap(t=>t.stems))
		let head=1+Math.max(0,...r.heads.map(h=>h.id),...conflicts.map(t=>t.head))
		const beamId=1+Math.max(0,...r.beams.map(b=>b.id))
		const staff=c.staff,stems=[c.stem,stem],heads=[c.head,head]
		const old=r.stems.find(s=>s.id===c.stem),m=g.masses.find(m=>m.id===c.mass)
		const prior={stem:old,head:r.heads.find(h=>h.id===c.head),link:r.links.headStem.find(t=>t.headId===c.head),records:[]}
		const make=(id,{x,y},owner)=>({id,x,y,staff,stems:[owner],size:[0,0],duration:null,hypothesis:true,alternatives:[{fill:'unresolved'}]})
		r.heads[r.heads.indexOf(prior.head)]=make(c.head,m,c.stem)
		r.heads.push(make(head,g.nodes[c.joint],stem))
		r.links.headStem[r.links.headStem.indexOf(prior.link)]={headId:c.head,stemId:c.stem,contact:'branch',hypothesis:true}
		r.links.headStem.push({headId:head,stemId:stem,contact:'branch',hypothesis:true})
		const {x:x1,y:y1}=g.nodes[c.joint],{x:x2,y:y2}=g.nodes[c.tip]
		r.stems[r.stems.indexOf(old)]={id:c.stem,lineId:old.lineId,lineIds:old.lineIds,staff,x1:old.x1,y1:old.y1,x2:old.x2,y2:old.y2,
			headPoint:old.freePoint,freePoint:old.headPoint,heads:[c.head],beams:[beamId,beamId+1],beamCount:2,hypothesis:true,alternatives:[]}
		r.stems.push({id:stem,lineId:c.line,lineIds:[c.line],staff,x1,y1,x2,y2,headPoint:[x1,y1],freePoint:[x2,y2],
			heads:[head],beams:[beamId],beamCount:1,hypothesis:true,alternatives:[{source:'grindă-ambiguă',beamCount:2}]})
		for(const [id,lineId,edge,members] of [[beamId,c.beam,c.arm,stems],[beamId+1,c.short,c.hook,[c.stem]]]){
			const {a,b}=g.edges.find(e=>e.id===edge)
			const {x:x1,y:y1}=g.nodes[a],{x:x2,y:y2}=g.nodes[b]
			r.beams.push({id,lineId,lineIds:[lineId],x1,y1,x2,y2,stems:members,hypothesis:true,open:true})
			for(const stemId of members)r.links.beamStem.push({stemId,beamId:id,contact:stemId===stem?'detached':'joint',hypothesis:true})
		}
		for(const [i,t] of r.unexplained.entries()){
			if(t.kind!=='trăsătură'||![c.armStroke,c.hookStroke].includes(t.id))continue
			prior.records.push({i,t})
			const beam=t.id===c.armStroke?beamId:beamId+1
			const u={...t,touches:{...t.touches,heads:t.touches.heads.filter(i=>i!==c.head),beams:[...t.touches.beams,beam]}}
			if(u.class==='linie-suplimentară')delete u.class
			r.unexplained[i]=u
		}
		r.beamGroups.push(stems)
		r.signals.push({kind:'grindă-ambiguă',stems,heads,proof:c,prior,hypothesis:true,
			note:'Traseul principal se întrerupe înaintea tijei vecine. Ramura scurtă are o singură incidență observată. Numărul de grinzi la tija vecină rămâne deschis.'})
	}
	fs.copyFileSync(base+'.meta.json',dir+'/'+page+'.meta.json')
	fs.writeFileSync(dir+'/'+page+'.json',JSON.stringify(input))
}
