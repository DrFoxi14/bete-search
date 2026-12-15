'use strict'
const fs=require('fs')
const {pages}=require('../data/muscima-pp/splits.json').waves.v1
const {decodeGray}=require('../tools/muscima/png')
const {index}=require('./cross-index')
const {proposals}=require('./beam-interior')
const dir='data/int-results/integral-beam-interior'
fs.mkdirSync(dir,{recursive:true})
for(const page of pages){
	const base='data/int-results/integral-open-pair/'+page
	const input=JSON.parse(fs.readFileSync(base+'.json','utf8')),ctx=index(input),{r,g}=ctx
	const changes=proposals(ctx,decodeGray('data/muscima-pp/images/'+page+'.png'))
	for(const c of changes){
		const conflicts=r.ownershipConflicts||[]
		let stem=1+Math.max(0,...r.stems.map(s=>s.id),...conflicts.flatMap(t=>t.stems))
		let head=1+Math.max(0,...r.heads.map(h=>h.id),...conflicts.map(t=>t.head))
		const beamId=1+Math.max(0,...r.beams.map(b=>b.id))
		const members=[],added=[],beams=c.paths.map((_,i)=>beamId+i)
		const detached=c.parts.find(p=>p.links)
		const prior=r.signals.filter(a=>a.items?.some(t=>t.kind==='masă'&&t.id===detached.mass))
		r.signals=r.signals.filter(a=>!prior.includes(a))
		for(const p of c.parts){
			const {line,start,tip,mass}=p,contact=p===detached?'detached':'branch'
			const {x:x1,y:y1}=g.nodes[start],{x:x2,y:y2}=g.nodes[tip]
			const {x,y}=g.masses.find(m=>m.id===mass)
			r.heads.push({id:head,x,y,staff:c.staff,stems:[stem],size:[0,0],duration:null,hypothesis:true,alternatives:[{fill:'unresolved'}]})
			r.stems.push({id:stem,lineId:line,lineIds:[line],staff:c.staff,x1,y1,x2,y2,headPoint:[x1,y1],freePoint:[x2,y2],
				heads:[head],beams,beamCount:beams.length,hypothesis:true,alternatives:[]})
			r.links.headStem.push({stemId:stem,headId:head,contact,hypothesis:true})
			for(const id of beams)r.links.beamStem.push({stemId:stem,beamId:id,contact:'joint',hypothesis:true})
			if(p===detached)r.signals.push({kind:'cap-detașat',heads:[head],stems:[stem],hypothesis:true,prior,
				note:'Masa este separată de tijă. Interpretările precedente rămân alternative.'})
			added.push({head,stem,mass,contact})
			members.push(stem++)
			head++
		}
		const {x:x1,y:y1}=g.nodes[c.parts[0].tip],{x:x2,y:y2}=g.nodes[c.parts.at(-1).tip]
		for(const [i,{line}] of c.paths.entries()){
			r.beams.push({id:beams[i],lineId:line,lineIds:[line],x1,y1,x2,y2,stems:members,hypothesis:true,open:true})
		}
		r.beamGroups.push(members)
		r.signals.push({kind:'grindă-ambiguă',heads:added.map(t=>t.head),stems:members,beams,proof:c,added,hypothesis:true,
			note:'Două căi independente între trei tije. Apartenența fragmentului comun și continuarea grupului rămân deschise.'})
	}
	fs.copyFileSync(base+'.meta.json',dir+'/'+page+'.meta.json')
	fs.writeFileSync(dir+'/'+page+'.json',JSON.stringify(input))
}
