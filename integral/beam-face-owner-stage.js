'use strict'
const fs=require('fs')
const {pages}=require('../data/muscima-pp/splits.json').waves.v1
const {decodeGray}=require('../tools/muscima/png')
const {index}=require('./cross-index')
const {beam}=require('./beam-record')
const {prior,name,detect}=require('./beam-stages').select('beam-face-owner')
const root='data/int-results/integral-',dir=root+name
fs.mkdirSync(dir,{recursive:true})
for(const page of pages){
	const base=root+prior+'/'+page
	const input=JSON.parse(fs.readFileSync(base+'.json','utf8')),ctx=index(input),{r}=ctx
	const im=decodeGray('data/muscima-pp/images/'+page+'.png')
	for(const proof of detect(ctx,im)){
		const {stems,bad,keep,line,stroke,mass,node,joint}=proof
		const sites=stems.map(i=>r.stems.find(s=>s.id===i))
		const heads=r.heads.filter(h=>sites.some(s=>s.heads.includes(h.id)))
		const record=r.unexplained.find(t=>t.kind==='trăsătură'&&t.id===stroke)
		const index=r.heads.findIndex(h=>h.id===bad)
		const signal=r.signals.findIndex(t=>t.heads?.includes(bad))
		const before=structuredClone({sites,heads,record,index,signal,warning:r.signals[signal],links:r.links.headStem})
		r.heads.splice(index,1)
		r.signals.splice(signal,1)
		r.links.headStem=r.links.headStem.filter(t=>t.headId!==bad).map(t=>t.headId===keep?
			{headId:keep,stemId:sites[1].id,hypothesis:true,contact:'mass'}:t)
		const b=sites[1],start=ctx.g.nodes[node],end=ctx.g.nodes[joint]
		b.heads=[keep]
		b.headPoint=[start.x,start.y]
		b.freePoint=[end.x,end.y]
		Object.assign(b,{x1:start.x,y1:start.y,x2:end.x,y2:end.y})
		for(const k of ['dir','u','vTop','vBottom','length'])delete b[k]
		const id=1+Math.max(-1,...r.beams.map(t=>t.id))
		r.beams.push({...beam(ctx.raw,id,line,stems),edges:[proof.edge],massIds:[mass],strokes:[stroke]})
		r.beamGroups.push([...stems])
		record.touches.heads=[]
		record.touches.beams.push(id)
		for(const s of sites){
			s.alternatives=[...(s.alternatives||[]),{beamCount:s.beamCount,source:'contur comun'}]
			s.beams.push(id)
			s.beamCount=1
			s.hypothesis=true
			r.links.beamStem.push({stemId:s.id,beamId:id,hypothesis:true})
		}
		const active=heads.filter(h=>h.id!==bad)
		for(const h of active){
			h.duration=null
			h.hypothesis=true
		}
		r.signals.push({kind:'grindă-ambiguă',source:name,stems,heads:active.map(h=>h.id),beams:[id],proof,before,hypothesis:true,
			note:'Contur comun închis prin ambele tije, grindă și portativ. Lectura de acord rămâne în arhivă.'})
	}
	fs.copyFileSync(base+'.meta.json',dir+'/'+page+'.meta.json')
	fs.writeFileSync(dir+'/'+page+'.json',JSON.stringify(input))
}
