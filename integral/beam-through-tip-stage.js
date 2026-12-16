'use strict'
const fs=require('fs')
const {pages}=require('../data/muscima-pp/splits.json').waves.v1
const {decodeGray}=require('../tools/muscima/png')
const {index}=require('./cross-index')
const {beam}=require('./beam-record')
const {prior,name,detect}=require('./beam-stages').select('beam-through-tip')
const root='data/int-results/integral-',dir=root+name
fs.mkdirSync(dir,{recursive:true})
for(const page of pages){
	const base=root+prior+'/'+page
	const input=JSON.parse(fs.readFileSync(base+'.json','utf8')),ctx=index(input),{r}=ctx
	const im=decodeGray('data/muscima-pp/images/'+page+'.png')
	for(const proof of detect(ctx,im)){
		const {stems,paths,replace,split}=proof
		const sites=r.stems.filter(s=>stems.includes(s.id))
		const heads=r.heads.filter(h=>sites.some(s=>s.heads.includes(h.id)))
		const owns=(p,u)=>u.kind==='masă'&&p.masses.includes(u.id)||u.kind==='trăsătură'&&p.records.includes(u.id)
		const records=r.unexplained.filter(u=>paths.some(p=>owns(p,u)))
		const before=structuredClone({sites,heads,records,bar:r.beams.find(b=>b.id===(replace??split?.bar))})
		const beams=[]
		for(const p of paths){
			const reuse=replace!=null&&!beams.length
			const id=reuse?replace:1+Math.max(...r.beams.map(b=>b.id))
			const bar={...beam(ctx.raw,id,p.line,stems),edges:p.edges,massIds:p.masses,strokes:p.records}
			beams.push(id)
			for(const u of records)if(owns(p,u)&&!u.touches.beams.includes(id))u.touches.beams.push(id)
			if(reuse){
				r.beams[r.beams.findIndex(b=>b.id===id)]=bar
				continue
			}
			r.beams.push(bar)
			for(const s of sites){
				s.beams.push(id)
				s.hypothesis=true
				r.links.beamStem.push({stemId:s.id,beamId:id,hypothesis:true})
			}
		}
		if(split){
			const old=before.bar,id=1+Math.max(...r.beams.map(b=>b.id))
			r.beams[r.beams.findIndex(b=>b.id===old.id)]=beam(ctx.raw,old.id,old.lineId,old.stems)
			r.beams.push({...beam(ctx.raw,id,split.line,split.stems),edges:split.edges})
			beams.push(id)
			for(const i of split.stems){
				const s=sites.find(t=>t.id===i)
				s.alternatives=[...(s.alternatives||[]),{beamCount:s.beamCount,source:'trasee reunite'}]
				s.beams.push(id)
				s.beamCount=s.beams.length
				r.links.beamStem.push({stemId:s.id,beamId:id,hypothesis:true})
			}
		}
		for(const h of heads){
			h.duration=null
			h.hypothesis=true
		}
		r.signals.push({kind:'grindă-ambiguă',source:name,stems,heads:heads.map(h=>h.id),beams,proof,before,hypothesis:true,
			note:'Trasee cu contacte la capete și incidențe interioare. Interpretarea anterioară și durata rămân deschise.'})
	}
	fs.copyFileSync(base+'.meta.json',dir+'/'+page+'.meta.json')
	fs.writeFileSync(dir+'/'+page+'.json',JSON.stringify(input))
}
