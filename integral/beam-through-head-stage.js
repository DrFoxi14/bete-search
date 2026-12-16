'use strict'
const fs=require('fs')
const {pages}=require('../data/muscima-pp/splits.json').waves.v1
const {decodeGray}=require('../tools/muscima/png')
const {index}=require('./cross-index')
const {beam}=require('./beam-record')
const {prior,name,detect}=require('./beam-stages').select('beam-through-head')
const root='data/int-results/integral-',dir=root+name
fs.mkdirSync(dir,{recursive:true})
for(const page of pages){
	const base=root+prior+'/'+page
	const input=JSON.parse(fs.readFileSync(base+'.json','utf8')),ctx=index(input),{r}=ctx
	for(const c of detect(ctx,decodeGray('data/muscima-pp/images/'+page+'.png'))){
		const id=1+Math.max(-1,...r.beams.map(b=>b.id))
		const fresh=1+Math.max(-1,...r.heads.map(h=>h.id),...(r.ownershipConflicts||[]).map(t=>t.head))
		const stems=r.stems.filter(s=>c.stems.includes(s.id))
		const heads=r.heads.filter(h=>stems.some(s=>s.heads.includes(h.id)))
		const j=r.links.headStem.findIndex(t=>t.stemId===c.other&&t.headId===c.head)
		if(j<0||r.links.headStem.some(t=>t.stemId===c.loose))continue
		const before=structuredClone({stems,heads,link:r.links.headStem[j],records:[]})
		r.beams.push({...beam(ctx.raw,id,c.line,c.stems),edges:c.tracks[0],open:true})
		r.beamGroups.push(c.stems.slice())
		for(const h of heads){
			h.duration=null
			h.hypothesis=true
		}
		for(const s of stems){
			s.alternatives.push({source:'grindă-ambiguă',beamCount:s.beamCount})
			s.beams.push(id)
			s.beamCount=1
			s.hypothesis=true
			const contact=s.id===c.other?'mass':s.id===c.loose?'detached':'joint'
			r.links.beamStem.push({stemId:s.id,beamId:id,hypothesis:true,contact})
		}
		for(const w of c.witnesses){
			const s=stems.find(t=>t.id===w.stem),replace=s.id===c.other
			const head={id:replace?c.head:fresh,x:w.x,y:w.y,staff:c.staff,stems:[s.id],size:[0,0],duration:null,hypothesis:true,alternatives:[{fill:'unresolved'}]}
			const link={headId:head.id,stemId:s.id,contact:'branch',hypothesis:true}
			if(replace){
				const old=s.headPoint
				s.headPoint=s.freePoint
				s.freePoint=old
				s.dir=null
				r.heads[r.heads.findIndex(h=>h.id===c.head)]=head
				r.links.headStem[j]=link
			}else{
				s.heads.push(fresh)
				r.heads.push(head)
				r.links.headStem.push(link)
			}
		}
		const items=[]
		for(const key of ['unexplained','residual'])for(const [i,t] of r[key].entries()){
			const owners=c.witnesses.filter(w=>t.edges?.some(e=>w.track.includes(e))).map(w=>w.stem===c.other?c.head:fresh)
			const carrier=t.edges?.some(e=>c.tracks[0].includes(e))
			const old=t.touches?.heads?.includes(c.head)
			if(!t.touches||!old&&!owners.length&&!carrier)continue
			before.records.push({key,i,t:structuredClone(t)})
			if(t.ledgerHeads?.includes(c.head)){
				t.ledgerHeads=t.ledgerHeads.filter(i=>i!==c.head)
				if(!t.ledgerHeads.length){
					delete t.ledgerHeads
					if(t.class==='linie-suplimentară')delete t.class
				}
			}
			t.touches.heads=[...new Set([...(t.touches.heads||[]).filter(k=>k!==c.head),...owners])]
			if(carrier||old)t.touches.beams=[...new Set([...(t.touches.beams||[]),id])]
			if(key==='unexplained'&&(carrier||owners.length))items.push({kind:t.kind,id:t.id})
		}
		r.signals.push({kind:'grindă-ambiguă',stems:c.stems,heads:stems.flatMap(s=>s.heads),beams:[id],proof:c,before,
			reservedLines:c.witnesses.map(w=>w.line),items,hypothesis:true,
			note:'Trasee terminale prin portativ. La o extremitate tija rămâne separată de grindă. Legătura este ipotetică, fără completarea golului.'})
	}
	fs.copyFileSync(base+'.meta.json',dir+'/'+page+'.meta.json')
	fs.writeFileSync(dir+'/'+page+'.json',JSON.stringify(input))
}
