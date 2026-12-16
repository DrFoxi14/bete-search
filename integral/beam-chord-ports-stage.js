'use strict'
const fs=require('fs')
const {pages}=require('../data/muscima-pp/splits.json').waves.v1
const {decodeGray}=require('../tools/muscima/png')
const {index}=require('./cross-index')
const {beam}=require('./beam-record')
const {prior,name,detect}=require('./beam-stages').select('beam-chord-ports')
const root='data/int-results/integral-',dir=root+name
fs.mkdirSync(dir,{recursive:true})
for(const page of pages){
	const base=root+prior+'/'+page
	const input=JSON.parse(fs.readFileSync(base+'.json','utf8')),ctx=index(input),{r}=ctx
	const im=decodeGray('data/muscima-pp/images/'+page+'.png')
	for(const proof of detect(ctx,im)){
		const {stems,line,stroke,contacts}=proof
		const sites=r.stems.filter(s=>stems.includes(s.id))
		const heads=r.heads.filter(h=>sites.some(s=>s.heads.includes(h.id)))
		const masses=contacts.flatMap(t=>t.mass==null?[]:[t.mass])
		const records=r.unexplained.filter(u=>u.kind==='masă'&&masses.includes(u.id)||u.kind==='trăsătură'&&u.id===stroke)
		const before=structuredClone({sites,heads,records})
		const id=1+Math.max(-1,...r.beams.map(b=>b.id))
		r.beams.push({...beam(ctx.raw,id,line,stems),edges:proof.edges,massIds:masses,strokes:[stroke]})
		r.beamGroups.push([...stems])
		for(const u of records)u.touches.beams.push(id)
		for(const s of sites){
			s.alternatives=[...(s.alternatives||[]),{beamCount:s.beamCount,source:'fără grinda comună'}]
			s.beams.push(id)
			s.beamCount=1
			s.hypothesis=true
			r.links.beamStem.push({stemId:s.id,beamId:id,hypothesis:true})
		}
		for(const h of heads){
			h.duration=null
			h.hypothesis=true
		}
		r.signals.push({kind:'grindă-ambiguă',source:name,stems,heads:heads.map(h=>h.id),beams:[id],proof,before,hypothesis:true,
			note:'Traseu între două acorduri, cu contacte prin cerneală comună. Durata rămâne deschisă.'})
	}
	fs.copyFileSync(base+'.meta.json',dir+'/'+page+'.meta.json')
	fs.writeFileSync(dir+'/'+page+'.json',JSON.stringify(input))
}
