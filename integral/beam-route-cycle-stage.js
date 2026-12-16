'use strict'
const fs=require('fs')
const {pages}=require('../data/muscima-pp/splits.json').waves.v1
const {decodeGray}=require('../tools/muscima/png')
const {index}=require('./cross-index')
const {beam}=require('./beam-record')
const {prior,name,detect}=require('./beam-stages').select('beam-route-cycle')
const root='data/int-results/integral-',dir=root+name
fs.mkdirSync(dir,{recursive:true})
for(const page of pages){
	const base=root+prior+'/'+page
	const input=JSON.parse(fs.readFileSync(base+'.json','utf8')),ctx=index(input),{r}=ctx
	for(const c of detect(ctx,decodeGray('data/muscima-pp/images/'+page+'.png'))){
		const {g}=ctx,conflicts=r.ownershipConflicts||[]
		const stem=1+Math.max(-1,...r.stems.map(s=>s.id),...conflicts.flatMap(t=>t.stems))
		const head=1+Math.max(-1,...r.heads.map(h=>h.id),...conflicts.map(t=>t.head))
		const id=1+Math.max(-1,...r.beams.map(b=>b.id))
		const members=[c.outer,c.anchor,stem],prior=r.stems.filter(s=>members.includes(s.id))
		const heads=r.heads.filter(h=>prior.some(s=>s.heads.includes(h.id)))
		const before=structuredClone({stems:prior,heads,records:[]})
		const {x,y}=g.masses[c.mass],{x:x1,y:y1}=g.nodes[c.gate],{x:x2,y:y2}=g.nodes[c.end]
		r.heads.push({id:head,x,y,staff:c.staff,stems:[stem],size:[0,0],duration:null,hypothesis:true,alternatives:[{fill:'unresolved'}]})
		r.stems.push({id:stem,lineId:c.line,lineIds:[c.line],staff:c.staff,x1,y1,x2,y2,headPoint:[x2,y2],freePoint:[x1,y1],
			heads:[head],beams:[],beamCount:0,hypothesis:true,alternatives:[],edges:c.shaft})
		r.links.headStem.push({stemId:stem,headId:head,contact:'detached',hypothesis:true})
		r.beamGroups.push(members)
		for(const h of heads){
			h.duration=null
			h.hypothesis=true
		}
		for(const [i,line] of [c.primary,c.secondary].entries()){
			const owners=members.slice(i)
			r.beams.push({...beam(ctx.raw,id+i,line,owners),edges:c.tracks[i],open:!i})
			for(const j of owners){
				const s=r.stems.find(s=>s.id===j)
				s.alternatives.push({source:'grindă-ambiguă',beamCount:s.beamCount})
				s.beams.push(id+i)
				s.beamCount=s.beams.length
				s.hypothesis=true
				const contact=j===c.outer?'detached':j===c.anchor&&!i?'branch':'joint'
				r.links.beamStem.push({stemId:j,beamId:id+i,contact,hypothesis:true})
			}
		}
		const items=[]
		for(const [i,t] of r.unexplained.entries()){
			const mass=t.kind==='masă'&&t.id===c.mass,shaft=t.edges?.some(e=>c.shaft.includes(e))
			const beams=c.tracks.flatMap((track,j)=>t.edges?.some(e=>track.includes(e))?[id+j]:[])
			if(!mass&&!shaft&&!beams.length)continue
			before.records.push({key:'unexplained',i,t:structuredClone(t)})
			if(mass)t.touches.heads.push(head)
			if(shaft)t.touches.stems.push(stem)
			t.touches.beams.push(...beams)
			items.push({kind:t.kind,id:t.id})
		}
		r.signals.push({kind:'grindă-ambiguă',heads:[...heads.map(h=>h.id),head],stems:members,beams:[id,id+1],
			proof:c,items,before,hypothesis:true,note:'Circuit cu două trasee. Capul și tija exterioară au contacte separate. Lectura de steag rămâne posibilă.'})
	}
	fs.copyFileSync(base+'.meta.json',dir+'/'+page+'.meta.json')
	fs.writeFileSync(dir+'/'+page+'.json',JSON.stringify(input))
}
