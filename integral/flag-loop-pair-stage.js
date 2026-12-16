'use strict'
const fs=require('fs')
const {pages}=require('../data/muscima-pp/splits.json').waves.v1
const {decodeGray}=require('../tools/muscima/png')
const {index}=require('./cross-index')
const {beam}=require('./beam-record')
const {prior,name,detect}=require('./beam-stages').select('flag-loop-pair')
const root='data/int-results/integral-',dir=root+name
fs.mkdirSync(dir,{recursive:true})
for(const page of pages){
	const base=root+prior+'/'+page
	const input=JSON.parse(fs.readFileSync(base+'.json','utf8')),ctx=index(input),{r}=ctx
	for(const p of detect(ctx,decodeGray('data/muscima-pp/images/'+page+'.png'))){
		const members=[p.stem,p.peer],stems=members.map(i=>r.stems.find(s=>s.id===i))
		const heads=r.heads.filter(h=>stems.some(s=>s.heads.includes(h.id)))
		const hookRecords=p.records||[p.record]
		const records=r.unexplained.filter(u=>u.kind==='trăsătură'&&(hookRecords.includes(u.id)||u.id===p.primaryRecord))
		const before=structuredClone(p.records?{stems,heads,records}:{stems,heads,record:records[0]})
		const id=1+Math.max(-1,...r.beams.map(b=>b.id))
		r.beamGroups.push(members)
		r.beams.push({...beam(ctx.raw,id,p.primary,members),edges:[p.bridge],...(p.detached?{open:true,detached:p.detached,strokes:p.primaryRecord==null?[]:[p.primaryRecord]}:{})},
			{...beam(ctx.raw,id+1,p.hook,[p.stem]),edges:p.body||[p.arm],strokes:hookRecords})
		for(const s of stems){
			s.alternatives=[...s.alternatives||[],{beamCount:s.beamCount,beams:[...s.beams],source:'grindă-ambiguă'}]
			s.beams=s.id===p.stem?[id,id+1]:[id]
			s.beamCount=s.beams.length
			s.hypothesis=true
			for(const beamId of s.beams)r.links.beamStem.push({stemId:s.id,beamId,hypothesis:true,contact:s.id===p.massStem?'mass':beamId===id&&p.detached?.includes(s.id)?'detached':'joint'})
		}
		for(const u of records)u.touches.beams.push(u.id===p.primaryRecord?id:id+1)
		for(const h of heads)Object.assign(h,{duration:null,hypothesis:true})
		r.signals.push({kind:'grindă-ambiguă',heads:heads.map(h=>h.id),stems:members,beams:[id,id+1],
			hypothesis:true,proof:p,before,reservedLines:[p.primary,p.hook],...(p.conflicts?
				{endpointConflicts:p.conflicts,flagAlternatives:p.slots}:{excludesSignal:p.slot}),
			note:p.conflicts?'Contactul grinzii contrazice capătul atribuit anterior capului de notă. Ambele lecturi sunt păstrate, durata rămâne deschisă.':p.detached?'Grinda comună are contacte întrerupte. Ordinea pe portativ permite o ipoteză de grup sau lectura cu steag. Durata rămâne deschisă.':'Traseu separat între capetele tijelor și ramură liberă la rând. Lectura cu steag și lectura cu grinzi se exclud. Durata rămâne deschisă.'})
	}
	fs.copyFileSync(base+'.meta.json',dir+'/'+page+'.meta.json')
	fs.writeFileSync(dir+'/'+page+'.json',JSON.stringify(input))
}
