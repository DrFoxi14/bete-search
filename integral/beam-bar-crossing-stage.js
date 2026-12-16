'use strict'
const fs=require('fs')
const {pages}=require('../data/muscima-pp/splits.json').waves.v1
const {decodeGray}=require('../tools/muscima/png')
const {index}=require('./cross-index')
const {beam}=require('./beam-record')
const {withdraw}=require('./withdraw-bar')
const {prior,name,detect}=require('./beam-stages').select('beam-bar-crossing')
const root='data/int-results/integral-',dir=root+name
fs.mkdirSync(dir,{recursive:true})
for(const page of pages){
	const base=root+prior+'/'+page
	const input=JSON.parse(fs.readFileSync(base+'.json','utf8')),ctx=index(input),{r}=ctx
	for(const c of detect(ctx,decodeGray('data/muscima-pp/images/'+page+'.png'))){
		const {g}=ctx,conflicts=r.ownershipConflicts||[]
		const stem=1+Math.max(-1,...r.stems.map(s=>s.id),...conflicts.flatMap(t=>t.stems))
		const id=1+Math.max(-1,...r.beams.map(b=>b.id))
		const members=c.members.slice(),owners=c.owners.slice()
		members.splice(c.index,0,stem)
		owners.splice(c.index,0,c.retired)
		const stems=r.stems.filter(s=>c.members.includes(s.id)),heads=r.heads.filter(h=>owners.includes(h.id))
		const j=r.links.headStem.findIndex(t=>t.stemId===c.reverse&&t.headId===c.retired)
		if(j<0)continue
		const before=structuredClone({stems,heads,j,link:r.links.headStem[j],records:[]})
		before.boundary=withdraw(r,c,stem)
		const old=stems.find(t=>t.id===c.reverse)
		old.heads=[c.keep]
		const previous=old.freePoint
		old.freePoint=old.headPoint
		old.headPoint=previous
		old.dir=null
		old.alternatives=old.alternatives.filter(a=>a.source!=='steag')
		for(const h of heads){
			h.duration=null
			h.hypothesis=true
		}
		r.heads[r.heads.findIndex(h=>h.id===c.retired)]={id:c.retired,x:c.x,y:c.y,staff:c.staff,stems:[stem],size:[0,0],
			duration:null,hypothesis:true,alternatives:[{fill:'unresolved'}]}
		const {x:x1,y:y1}=g.nodes[c.root],{x:x2,y:y2}=g.nodes[c.base]
		r.stems.push({id:stem,lineId:c.line,lineIds:[c.line],staff:c.staff,x1,y1,x2,y2,headPoint:[x1,y1],freePoint:[x2,y2],
			heads:[c.retired],beams:[],beamCount:0,alternatives:[],edges:c.shaft})
		r.links.headStem[j]={stemId:stem,headId:c.retired,contact:'branch',hypothesis:true}
		r.beamGroups.push(members)
		r.beams.push({...beam(ctx.raw,id,c.beam,members),edges:c.track})
		for(const sid of members){
			const s=r.stems.find(t=>t.id===sid)
			s.alternatives.push({source:'grindă-ambiguă',beamCount:s.beamCount})
			s.hypothesis=true
			s.beams.push(id)
			s.beamCount=1
			r.links.beamStem.push({stemId:sid,beamId:id,hypothesis:true,contact:'joint'})
		}
		const items=[]
		for(const [i,t] of r.unexplained.entries()){
			const carrier=t.edges?.some(e=>c.track.includes(e))
			const head=t.edges?.includes(c.headEdge)
			const arm=t.edges?.some(e=>c.arms.includes(e))
			if(!carrier&&!head&&!arm)continue
			before.records.push({key:'unexplained',i,t:structuredClone(t)})
			if(carrier)t.touches.beams.push(id)
			if(arm||head)t.touches.heads.push(c.retired)
			if(arm&&t.id===c.records[0]){
				const partner=r.unexplained.find(a=>a.kind===t.kind&&a.id===c.records[2])
				t.class='linie-suplimentară'
				t.ledgerHeads=[c.retired]
				t.edges=c.arms
				t.lineIds=[...new Set([...t.lineIds,...partner.lineIds])]
				t.box=t.box.map((v,k)=>k<2?Math.min(v,partner.box[k]):Math.max(v,partner.box[k]))
				t.hypothesis=true
				t.contact='joint'
			}
			if(arm&&t.id===c.records[2])t.partOfLedger=c.records[0]
			items.push({kind:t.kind,id:t.id})
		}
		before.records.push({key:'signals',i:c.flag,t:r.signals[c.flag]})
		r.signals[c.flag]={kind:'cap-ambiguu',heads:[c.keep],stems:[c.reverse],hypothesis:true,
			note:'Atribuirea anterioară a steagului depinde de sensul tijei.'}
		r.signals.push({kind:'grindă-ambiguă',heads:owners,stems:members,beams:[id],proof:c,before,items,
			reservedLines:[c.headLine],hypothesis:true,note:'Traseu comun cu portativul. Limita de măsură rămâne o alternativă în istoric.'})
	}
	fs.copyFileSync(base+'.meta.json',dir+'/'+page+'.meta.json')
	fs.writeFileSync(dir+'/'+page+'.json',JSON.stringify(input))
}
