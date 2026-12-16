'use strict'
const fs=require('fs')
const {pages}=require('../data/muscima-pp/splits.json').waves.v1
const {decodeGray}=require('../tools/muscima/png')
const {index}=require('./cross-index')
const {beam,release}=require('./beam-record')
const {prior,name,detect}=require('./beam-stages').select('exterior-beams')
const root='data/int-results/integral-',dir=root+name
fs.mkdirSync(dir,{recursive:true})
for(const page of pages){
	const base=root+prior+'/'+page
	const input=JSON.parse(fs.readFileSync(base+'.json','utf8')),ctx=index(input),{r,g}=ctx
	const changes=[]
	for(const c of detect(ctx,decodeGray('data/muscima-pp/images/'+page+'.png'))){
		const stems=r.stems.filter(s=>c.members.includes(s.id))
		const heads=r.heads.filter(h=>stems.some(s=>s.heads.includes(h.id)))
		const id=c.prior??1+Math.max(-1,...r.beams.map(b=>b.id))
		const old=r.beams.find(b=>b.id===id)
		const all=[...c.route,...c.hooks.flatMap(h=>h.edges)]
		const records=r.unexplained.filter(u=>u.kind==='trăsătură'&&u.edges?.some(i=>all.includes(i)))
		const strokes=ids=>records.filter(u=>u.edges.some(i=>ids.includes(i))).map(u=>u.id)
		const before=structuredClone({stems,heads,records,previous:old})
		const b=beam(ctx.raw,id,c.lines[0],c.members)
		const [a,z]=c.tips.map(i=>g.nodes[i])
		Object.assign(b,{lineIds:c.lines,edges:c.route,x1:a.x,y1:a.y,x2:z.x,y2:z.y,strokes:strokes(c.route)})
		if(old){
			r.beams[r.beams.indexOf(old)]=b
			before.branchConflicts=[]
			for(const [i,t] of r.signals.entries()){
				const arm=t.proof?.proof
				if(t.kind!=='ramură-de-acord'||!t.competingBeams?.includes(id)||!arm?.edges||
					!old.lineIds.includes(arm.branchLine))continue
				if(c.lines.includes(arm.branchLine)||arm.edges.some(e=>c.route.includes(e)))continue
				before.branchConflicts.push([i,structuredClone(t)])
				t.competingBeams=t.competingBeams.filter(j=>j!==id)
				arm.competingBeams=arm.competingBeams.filter(j=>j!==id)
				if(!t.competingBeams.length)t.note="Ramura are acum un traseu separat de grindă. Durata rămâne deschisă."
			}
			changes.push({previous:old,beam:id,signal:before})
		}else{
			r.beams.push(b)
			r.beamGroups.push(c.members)
			for(const s of stems){
				s.beams.push(id)
				s.beamCount=s.beams.length
				r.links.beamStem.push({stemId:s.id,beamId:id,hypothesis:true,contact:'joint'})
			}
		}
		const beams=[id]
		for(const h of c.hooks){
			const next=1+Math.max(...r.beams.map(t=>t.id))
			const secondary=beam(ctx.raw,next,h.line,[h.stem])
			r.beams.push({...secondary,edges:h.edges,strokes:strokes(h.edges)})
			r.links.beamStem.push({stemId:h.stem,beamId:next,hypothesis:true,contact:'joint'})
			const s=stems.find(t=>t.id===h.stem)
			s.beams.push(next)
			s.beamCount=s.beams.length
			beams.push(next)
		}
		for(const s of stems){
			const tip=g.nodes[c.tips[c.shafts.findIndex(q=>q.stem===s.id)]]
			s.freePoint=[tip.x,tip.y]
			s.hypothesis=true
		}
		for(const h of heads)Object.assign(h,{duration:null,hypothesis:true})
		for(const t of r.beams.filter(t=>beams.includes(t.id)))for(const u of records){
			if(t.strokes.includes(u.id)&&!u.touches.beams.includes(t.id))u.touches.beams.push(t.id)
		}
		r.signals.push({kind:'grindă-ambiguă',heads:heads.map(h=>h.id),stems:c.members,beams,
			hypothesis:true,proof:c,before,reservedLines:[...c.lines,...c.hooks.map(h=>h.line)],
			note:'Traseu exterior între joncțiunile tijelor. Componența acordurilor și duratele rămân deschise.'})
	}
	release(ctx,changes)
	for(const c of changes)c.signal.released=c.released
	fs.copyFileSync(base+'.meta.json',dir+'/'+page+'.meta.json')
	fs.writeFileSync(dir+'/'+page+'.json',JSON.stringify(input))
}
