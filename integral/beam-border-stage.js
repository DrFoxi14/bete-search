'use strict'
const fs=require('fs')
const {pages}=require('../data/muscima-pp/splits.json').waves.v1
const {decodeGray}=require('../tools/muscima/png')
const {index}=require('./cross-index')
const {borders}=require('./beam-border')
const dir='data/int-results/integral-beam-border'
fs.mkdirSync(dir,{recursive:true})
for(const page of pages){
	const base='data/int-results/integral-beam-lanes/'+page
	const input=JSON.parse(fs.readFileSync(base+'.json','utf8')),ctx=index(input),{r,g}=ctx
	const changes=borders(ctx,decodeGray('data/muscima-pp/images/'+page+'.png'))
	for(const c of changes){
		const conflicts=r.ownershipConflicts||[]
		const stem=1+Math.max(0,...r.stems.map(s=>s.id),...conflicts.flatMap(t=>t.stems))
		const head=1+Math.max(0,...r.heads.map(h=>h.id),...conflicts.map(t=>t.head))
		const staff=c.staff,stems=[],heads=[],prior={heads:[],stems:[],links:[],signals:[],records:[]}
		const group=r.beamGroups.find(ids=>ids.includes(c.outer))
		for(const p of c.parts){
			const id=p.owner===c.neighbour.owner?head+1:p.owner??head,sid=p.stem??stem
			const {x,y}=g.nodes[p.center],{x:x1,y:y1}=g.nodes[p.start],{x:x2,y:y2}=g.nodes[p.tip]
			const h={id,x,y,lineId:p.head,staff,stems:[sid],size:[0,0],duration:null,hypothesis:true,alternatives:[{fill:'unresolved'}]}
			const beams=sid===stem||sid===c.outer?[c.front,c.back]:[c.back]
			const s={id:sid,lineId:p.line,lineIds:[p.line],staff,x1,y1,x2,y2,headPoint:[x1,y1],freePoint:[x2,y2],
				heads:[id],beams,beamCount:beams.length,hypothesis:true,alternatives:[]}
			const link={headId:id,stemId:sid,contact:'detached',hypothesis:true}
			if(p.stem!==undefined){
				const i=r.heads.findIndex(t=>t.id===p.owner),j=r.stems.findIndex(t=>t.id===sid),k=r.links.headStem.findIndex(t=>t.headId===p.owner)
				prior.heads.push(r.heads[i])
				prior.stems.push(r.stems[j])
				prior.links.push(r.links.headStem[k])
				r.heads[i]=h
				r.stems[j]=s
				r.links.headStem[k]=link
			}else{
				r.heads.push(h)
				r.stems.push(s)
				r.links.headStem.push(link)
				group.push(sid)
			}
			for(const beamId of beams){
				const bar=r.beams.find(b=>b.id===beamId)
				if(bar.stems.includes(sid))continue
				bar.stems.push(sid)
				r.links.beamStem.push({stemId:sid,beamId,contact:sid===c.outer?'mass':'joint',hypothesis:true})
			}
			heads.push(id)
			stems.push(sid)
		}
		const n=c.neighbour,sid=stem+1
		const {x:x1,y:y1}=g.nodes[n.start],{x:x2,y:y2}=g.nodes[n.tip]
		const {x,y}=prior.heads.find(h=>h.id===n.owner)
		r.heads.push({id:n.owner,x,y,staff:n.staff,stems:[sid],size:[0,0],duration:null,hypothesis:true,alternatives:[{fill:'unresolved'}]})
		r.stems.push({id:sid,lineId:n.line,lineIds:[n.line],staff:n.staff,x1,y1,x2,y2,headPoint:[x1,y1],freePoint:[x2,y2],
			heads:[n.owner],beams:[],beamCount:0,hypothesis:true,alternatives:[]})
		r.links.headStem.push({headId:n.owner,stemId:sid,contact:'detached',hypothesis:true})
		heads.push(n.owner)
		stems.push(sid)
		prior.signals=r.signals.filter(a=>a.kind==='umplere-ambiguă'&&a.heads?.some(i=>heads.includes(i)))
		r.signals=r.signals.filter(a=>!prior.signals.includes(a))
		for(const [i,t] of r.unexplained.entries()){
			const added=t.kind==='trăsătură'&&c.ledgers.includes(t.id)
			const merged=t.kind==='trăsătură'&&c.merged.includes(t.id)
			const moved=t.ledgerHeads?.includes(n.owner)
			if(!added&&!merged&&!moved&&!t.touches?.heads.some(id=>heads.includes(id)&&id!==n.owner))continue
			prior.records.push({i,t})
			const u={...t,touches:{...t.touches,heads:t.touches.heads.filter(id=>!heads.includes(id)||id===n.owner)}}
			if(merged){
				delete u.class
				delete u.ledgerHeads
				u.touches.beams=[...new Set([...u.touches.beams,c.back])]
			}else if(added||moved){
				u.class='linie-suplimentară'
				u.hypothesis=true
				u.ledgerHeads=[n.owner]
				u.staves=[n.staff]
				u.measures=t.measures.filter(m=>m.staff===n.staff)
			}
			r.unexplained[i]=u
		}
		if(c.flag)r.signals.push({kind:'steag-ambiguu',heads:[n.owner],stems:[sid],flags:1,hypothesis:true,
			items:c.flag.items.map(id=>({kind:'trăsătură',id})),readings:['fără steag','1 steag'],
			note:'Traseul revine prin rândurile tijei și se termină liber.'})
		r.signals.push({kind:'grindă-ambiguă',heads,stems,proof:c,prior,hypothesis:true,
			note:'Ramuri detașate de tije, asociate prin ordinea intersecțiilor. Masa disputată rămâne ipoteză pe portativul vecin. Legăturile anterioare se păstrează în istoric.'})
	}
	fs.copyFileSync(base+'.meta.json',dir+'/'+page+'.meta.json')
	fs.writeFileSync(dir+'/'+page+'.json',JSON.stringify(input))
}
