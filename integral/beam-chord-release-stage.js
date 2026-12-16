'use strict'
const fs=require('fs')
const {pages}=require('../data/muscima-pp/splits.json').waves.v1
const {decodeGray}=require('../tools/muscima/png')
const {index}=require('./cross-index')
const {beam}=require('./beam-record')
const {prior,name,detect}=require('./beam-stages').select('beam-chord-release')
const root='data/int-results/integral-',dir=root+name
fs.mkdirSync(dir,{recursive:true})
for(const page of pages){
	const base=root+prior+'/'+page
	const input=JSON.parse(fs.readFileSync(base+'.json','utf8')),ctx=index(input),{r}=ctx
	for(const c of detect(ctx,decodeGray('data/muscima-pp/images/'+page+'.png'))){
		const {g}=ctx,conflicts=r.ownershipConflicts||[]
		const stem=1+Math.max(-1,...r.stems.map(s=>s.id),...conflicts.flatMap(t=>t.stems))
		const id=1+Math.max(-1,...r.beams.map(b=>b.id))
		const members=[c.anchor,stem,c.outer],stems=r.stems.filter(s=>members.includes(s.id))
		const anchor=stems.find(t=>t.id===c.anchor),outer=stems.find(t=>t.id===c.outer)
		const owners=[...c.heads,...outer.heads]
		const heads=r.heads.filter(h=>owners.includes(h.id)),links=r.links.headStem.filter(t=>c.heads.includes(t.headId))
		const before=structuredClone({stems,heads,links,records:[]})
		const {x:x1,y:y1}=g.nodes[c.headEnd],{x:x2,y:y2}=g.nodes[c.base]
		r.stems.push({id:stem,lineId:c.line,lineIds:[c.line],staff:c.staff,x1,y1,x2,y2,headPoint:[x1,y1],freePoint:[x2,y2],
			heads:[c.heads[1]],beams:[],beamCount:0,alternatives:[],edges:c.shaft})
		anchor.heads=[c.heads[0]]
		anchor.headPoint=anchor.freePoint
		anchor.freePoint=[g.nodes[c.root].x,g.nodes[c.root].y]
		anchor.dir=null
		anchor.alternatives=anchor.alternatives.filter(a=>a.source!=='steag')
		for(const [i,hid] of c.heads.entries()){
			const {x,y}=g.masses[c.masses[i]],sid=members[i]
			r.heads[r.heads.findIndex(h=>h.id===hid)]={id:hid,x,y,staff:c.staff,stems:[sid],size:[0,0],
				duration:null,hypothesis:true,alternatives:[{fill:'unresolved'}]}
			r.links.headStem[r.links.headStem.findIndex(t=>t.headId===hid)]={headId:hid,stemId:sid,hypothesis:true,contact:'detached'}
		}
		const far=heads.find(h=>h.id===outer.heads[0])
		far.duration=null
		far.hypothesis=true
		r.beamGroups.push(members)
		const tracks=[c.primary,c.inner]
		for(const [i,t] of tracks.entries()){
			const attached=i?members.slice(0,-1):members
			r.beams.push({...beam(ctx.raw,id+i,t.line,attached),edges:t.edges,open:!i})
			for(const j of attached){
				const s=r.stems.find(s=>s.id===j)
				s.hypothesis=true
				s.alternatives.push({source:'grindă-ambiguă',beamCount:s.beamCount})
				s.beams.push(id+i)
				s.beamCount=s.beams.length
				const contact=j===c.outer?'detached':j===stem?'joint':i?'mass':'branch'
				r.links.beamStem.push({stemId:j,beamId:id+i,contact,hypothesis:true})
			}
		}
		const items=[]
		for(const [i,t] of r.unexplained.entries()){
			const beams=tracks.flatMap((b,j)=>t.edges?.some(e=>b.edges.includes(e))?[id+j]:[])
			const shaft=t.edges?.some(e=>c.shaft.includes(e))
			const k=t.kind==='masă'?c.masses.indexOf(t.id):-1
			const ledger=t.kind==='trăsătură'?c.ledgers.findIndex(l=>l.id===t.id):-1
			if(!beams.length&&!shaft&&k<0&&ledger<0&&!t.touches?.heads?.some(h=>c.heads.includes(h)))continue
			before.records.push({key:'unexplained',i,t:structuredClone(t)})
			t.touches.heads=t.touches.heads.filter(h=>!c.heads.includes(h))
			if(ledger>=0){
				t.class='linie-suplimentară'
				t.ledgerHeads=[c.heads[ledger]]
				t.touches.heads.push(c.heads[ledger])
				t.hypothesis=true
				t.contact=c.ledgers[ledger].connected?'mass':'detached'
			}
			if(k>=0)t.touches.heads.push(c.heads[k])
			if(shaft)t.touches.stems.push(stem)
			t.touches.beams.push(...beams)
			if(beams.length||shaft||k>=0||ledger>=0)items.push({kind:t.kind,id:t.id})
		}
		for(const [i,t] of r.signals.entries()){
			if(i!==c.flag&&!(t.kind==='umplere-ambiguă'&&t.heads?.some(h=>c.heads.includes(h))))continue
			before.records.push({key:'signals',i,t})
			r.signals[i]={kind:i===c.flag?'cap-ambiguu':'umplere-ambiguă',heads:c.heads,stems:members.slice(0,-1),
				hypothesis:true,note:'Interpretarea inițială a acordului și a steagului este păstrată în istoricul grupului.'}
		}
		r.signals.push({kind:'grindă-ambiguă',heads:owners,stems:members,beams:[id,id+1],hypothesis:true,
			proof:c,before,items,reservedLines:c.ledgers.map(l=>l.line),note:'Două contacte atribuite anterior unui acord. Capetele și extremitatea liberă a grinzii rămân separate.'})
	}
	fs.copyFileSync(base+'.meta.json',dir+'/'+page+'.meta.json')
	fs.writeFileSync(dir+'/'+page+'.json',JSON.stringify(input))
}
