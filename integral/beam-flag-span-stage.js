'use strict'
const fs=require('fs')
const {pages}=require('../data/muscima-pp/splits.json').waves.v1
const {decodeGray}=require('../tools/muscima/png')
const {index}=require('./cross-index')
const {beam}=require('./beam-record')
const {prior,name,detect}=require('./beam-stages').select('beam-flag-span')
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
		const stems=c.members.map(i=>r.stems.find(s=>s.id===i))
		const heads=stems.map(s=>r.heads.find(h=>h.id===s.heads[0]))
		const before=structuredClone({stems,heads,records:[]})
		const members=c.members.slice()
		members.splice(c.index,0,stem)
		const owners=heads.map(h=>h.id)
		owners.splice(c.index,0,head)
		const {x,y}=c.mass===undefined?c:g.masses[c.mass],{x:x1,y:y1}=g.nodes[c.headEnd],{x:x2,y:y2}=g.nodes[c.tip]
		r.heads.push({id:head,x,y,staff:c.staff,stems:[stem],size:[0,0],duration:null,hypothesis:true,alternatives:[{fill:'unresolved'}]})
		r.stems.push({id:stem,lineId:c.line,lineIds:[c.line],staff:c.staff,x1,y1,x2,y2,headPoint:[x1,y1],freePoint:[x2,y2],
			heads:[head],beams:[],beamCount:0,alternatives:[],edges:c.shaft})
		r.links.headStem.push({stemId:stem,headId:head,contact:'detached',hypothesis:true})
		r.beamGroups.push(members)
		r.beams.push({...beam(ctx.raw,id,c.beam,members),edges:c.track,open:true})
		for(const h of heads){
			h.duration=null
			h.hypothesis=true
		}
		for(const j of members){
			const s=r.stems.find(t=>t.id===j)
			if(j===c.anchor)s.alternatives=s.alternatives.filter(a=>a.source!=='steag')
			s.alternatives.push({source:'grindă-ambiguă',beamCount:s.beamCount})
			s.hypothesis=true
			s.beams.push(id)
			s.beamCount=1
			r.links.beamStem.push({stemId:j,beamId:id,hypothesis:true,contact:j===c.anchor?(c.contact||'joint'):'detached'})
		}
		const items=[]
		for(const [i,t] of r.unexplained.entries()){
			const ledger=t.kind==='trăsătură'&&t.id===c.stroke
			const branch=t.edges?.some(e=>c.headEdges?.includes(e))
			const mass=t.kind==='masă'&&t.id===c.mass
			const carrier=t.edges?.some(e=>c.track.includes(e))
			const shaft=t.edges?.some(e=>c.shaft.includes(e))
			if(!branch&&!mass&&!ledger&&!carrier&&!shaft)continue
			before.records.push({key:'unexplained',i,t:structuredClone(t)})
			if(shaft){
				t.touches.stems.push(stem)
				if(t.class==='candidat-tijă')delete t.class
			}
			if(carrier)t.touches.beams.push(id)
			if(ledger||mass||branch)t.touches.heads.push(head)
			if(branch&&t.class==='candidat-tijă')delete t.class
			if(ledger){
				t.class='linie-suplimentară'
				t.ledgerHeads=[head]
				t.hypothesis=true
				t.contact=c.headLine===undefined?'mass':'joint'
			}
			items.push({kind:t.kind,id:t.id})
		}
		before.records.push({key:'signals',i:c.flag,t:r.signals[c.flag]})
		r.signals[c.flag]={kind:'cap-ambiguu',heads:[head],stems:[stem],hypothesis:true,
			note:'Cap separat de tijă. Vechea interpretare de steag se păstrează în istoricul grupului.'}
		r.signals.push({kind:'grindă-ambiguă',heads:owners,stems:members,beams:[id],proof:c,before,items,
			reservedLines:[c.ledger,c.headLine].filter(i=>i!==undefined),hypothesis:true,note:'O singură incidență directă pe traseu. Restul contactelor sunt ipoteze de ordine.'})
	}
	fs.copyFileSync(base+'.meta.json',dir+'/'+page+'.meta.json')
	fs.writeFileSync(dir+'/'+page+'.json',JSON.stringify(input))
}
