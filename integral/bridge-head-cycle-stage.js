'use strict'
const fs=require('fs')
const {pages}=require('../data/muscima-pp/splits.json').waves.v1
const {decodeGray}=require('../tools/muscima/png')
const {index}=require('./cross-index')
const {beam}=require('./beam-record')
const {prior,name,detect}=require('./beam-stages').select('bridge-head-cycle')
const root='data/int-results/integral-',dir=root+name
fs.mkdirSync(dir,{recursive:true})
for(const page of pages){
	const base=root+prior+'/'+page
	const input=JSON.parse(fs.readFileSync(base+'.json','utf8')),ctx=index(input),{r,g}=ctx
	const im=decodeGray('data/muscima-pp/images/'+page+'.png')
	let id=Math.max(...r.heads.map(h=>h.id),...(r.ownershipConflicts||[]).map(t=>t.head))
	for(const p of detect(ctx,im)){
		const members=[p.stem,p.peer],stems=members.map(i=>r.stems.find(s=>s.id===i))
		const moved=stems.find(s=>s.id===p.replace),head=++id
		const before={}
		const save=(field,test)=>{
			const entries=[...(r.links[field]||r[field]).entries()].filter(([,q])=>test(q))
			before[field]=structuredClone(entries)
			return entries
		}
		const pts=g.edges.find(e=>e.id===p.head).points
		const samples=[...new Set(pts.map(([x,y])=>Math.round(x)+im.width*Math.round(y)))]
		const xs=samples.map(i=>i%im.width),ys=samples.map(i=>Math.floor(i/im.width))
		const mean=a=>a.reduce((n,x)=>n+x,0)/a.length
		const extent=a=>(Math.max(...a)-Math.min(...a)+1)/r.frame.S
		const choices=r.signals.find(t=>t.kind==='portativ-ambiguu'&&t.heads?.includes(p.old))?.staves
		const staff=choices?{staff:null,staffChoices:choices}:{staff:moved.staff}
		for(const [i,h] of save('heads',h=>stems.some(s=>s.heads.includes(h.id)))){
			if(h.id===p.old)r.heads[i]={id:head,x:mean(xs),y:mean(ys),size:[extent(xs),extent(ys)],...staff,
				stems:[moved.id],hypothesis:true,duration:null,alternatives:[{fill:'unresolved'}]}
			else Object.assign(h,{duration:null,hypothesis:true})
		}
		for(const [i] of save('headStem',q=>q.headId===p.old))
			r.links.headStem[i]={stemId:moved.id,headId:head,hypothesis:true,contact:name}
		const main=1+Math.max(-1,...r.beams.map(b=>b.id))
		save('stems',s=>members.includes(s.id))
		moved.heads=[head]
		const point=moved.headPoint
		moved.headPoint=moved.freePoint
		moved.freePoint=point
		moved.dir=null
		delete moved.u
		for(const s of stems){
			s.alternatives=[...s.alternatives||[],{beamCount:s.beamCount,beams:[...s.beams],source:'grindă-ambiguă'}]
			s.beams=s.id===p.stem?[main,main+1]:[main]
			s.beamCount=s.beams.length
			s.hypothesis=true
			for(const beamId of s.beams)r.links.beamStem.push({stemId:s.id,beamId,hypothesis:true,contact:s.id===p.peer?'mass':'joint'})
		}
		r.beamGroups.push(members)
		r.beams.push({...beam(ctx.raw,main,p.primary,members),edges:p.bridge},
			{...beam(ctx.raw,main+1,p.hook,[p.stem]),edges:p.body})
		for(const field of ['unexplained','residual','disagree']){
			const changed=save(field,u=>u.touches?.heads?.includes(p.old)||u.ledgerHeads?.includes(p.old)||
				field==='unexplained'&&u.edges?.some(i=>i===p.head||p.bridge.includes(i)||p.body.includes(i)))
			for(const [,u] of changed){
				u.touches.heads=u.touches.heads.filter(i=>i!==p.old)
				if(u.ledgerHeads?.includes(p.old)){
					u.ledgerHeads=u.ledgerHeads.filter(i=>i!==p.old)
					if(!u.ledgerHeads.length){
						delete u.class
						delete u.ledgerHeads
					}
				}
				if(field!=='unexplained')continue
				if(u.edges?.includes(p.head))u.touches.heads.push(head)
				if(u.edges?.some(i=>p.bridge.includes(i)))u.touches.beams.push(main)
				if(u.edges?.some(i=>p.body.includes(i)))u.touches.beams.push(main+1)
			}
		}
		for(const [i,q] of save('signals',q=>q.heads?.includes(p.old))){
			r.signals[i]={...q,heads:q.heads.filter(i=>i!==p.old),hypothesis:true,alternativeOnly:true}
		}
		r.signals.push({kind:'grindă-ambiguă',heads:stems.flatMap(s=>s.heads),stems:members,beams:[main,main+1],
			hypothesis:true,proof:p,before,reservedLines:[p.primary,p.hook,p.line],excludesSignal:p.slot,
			note:'Circuit la grindă și ramură la capătul opus. Lectura cu steag rămâne alternativă. Durata este deschisă.'})
	}
	fs.copyFileSync(base+'.meta.json',dir+'/'+page+'.meta.json')
	fs.writeFileSync(dir+'/'+page+'.json',JSON.stringify(input))
}
