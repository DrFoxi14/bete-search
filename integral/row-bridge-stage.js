'use strict'
const fs=require('fs')
const {pages}=require('../data/muscima-pp/splits.json').waves.v1
const {decodeGray}=require('../tools/muscima/png')
const {index}=require('./cross-index')
const {groups,ledger}=require('./row-bridge')
const dir='data/int-results/integral-row-bridge'
fs.mkdirSync(dir,{recursive:true})
for(const page of pages){
	const base='data/int-results/integral-row-return/'+page
	const input=JSON.parse(fs.readFileSync(base+'.json','utf8')),ctx=index(input),{r,g}=ctx
	const changes=groups(ctx,decodeGray('data/muscima-pp/images/'+page+'.png'))
	for(const c of changes){
		const conflicts=r.ownershipConflicts||[]
		const prior={heads:[],stems:[],ink:[]}
		const members=c.peers.slice(),added=[]
		const beamId=1+Math.max(0,...r.beams.map(b=>b.id))
		for(const id of members){
			const s=r.stems.find(s=>s.id===id)
			prior.stems.push(structuredClone(s))
			for(const h of r.heads.filter(h=>s.heads.includes(h.id))){
				prior.heads.push(structuredClone(h))
				h.duration=null
			}
			s.beams.push(beamId)
			s.beamCount=s.beams.length
		}
		function add(line,start,end,center,contact){
			const stem=1+Math.max(...r.stems.map(s=>s.id),...conflicts.flatMap(t=>t.stems))
			const head=1+Math.max(...r.heads.map(h=>h.id),...conflicts.map(t=>t.head))
			const {x:x1,y:y1}=g.nodes[start],{x:x2,y:y2}=g.nodes[end]
			r.heads.push({id:head,staff:c.staff,x:center.x,y:center.y,stems:[stem],size:[0,0],
				duration:null,hypothesis:true,alternatives:[{fill:'unresolved'}]})
			r.stems.push({id:stem,staff:c.staff,lineId:line,lineIds:[line],heads:[head],x1,y1,x2,y2,
				headPoint:[x1,y1],freePoint:[x2,y2],beams:[beamId],beamCount:1,alternatives:[],hypothesis:true})
			r.links.headStem.push({stemId:stem,headId:head,contact,hypothesis:true})
			members.push(stem)
			added.push({head,stem,contact})
		}
		add(c.line,c.fork,c.vInner,g.nodes[c.fork],'fork')
		add(c.outer,c.root,c.end,g.masses.find(m=>m.id===c.mass),'detached')
		const lineIds=[c.carrier,c.extension]
		r.beams.push({id:beamId,lineId:c.carrier,lineIds,stems:members,hypothesis:true})
		for(const stemId of members)r.links.beamStem.push({stemId,beamId,hypothesis:true})
		r.beamGroups.push(members)
		const claimed=new Set([...c.route,...c.tips,c.arm,c.port,...lineIds.flatMap(i=>ctx.edges.get(i).map(e=>e.id))])
		const stroke=ledger(ctx,c)
		if(stroke){
			prior.ledger=structuredClone(stroke)
			stroke.class='linie-suplimentară'
			stroke.hypothesis=true
			stroke.staves=[...new Set([...stroke.staves,c.staff])]
			stroke.touches.heads.push(added[0].head)
			stroke.touches.stems.push(added[0].stem)
		}
		r.unexplained=r.unexplained.filter((u,index)=>{
			if(u.edges?.some(i=>c.tips.includes(i)))return true
			if(!(u.kind==='masă'&&u.id===c.mass)&&!(u.edges?.length&&u.edges.every(i=>claimed.has(i))))return true
			prior.ink.push({index,u})
			return false
		})
		const [inner,outer]=added
		r.signals.push({kind:'cap-detașat',heads:[outer.head],stems:[outer.stem],hypothesis:true,
			note:'Masa de cerneală este izolată. Legătura cu tija rămâne ipotetică.'})
		const staves=[...new Set([c.staff,...prior.stems.map(s=>s.staff)])]
		if(staves.length>1)r.signals.push({kind:'portativ-ambiguu',heads:[inner.head],stems:[inner.stem],
			staves,hypothesis:true,note:'Grupul conține atribuiri la portative diferite.'})
		r.signals.push({kind:'grindă-ambiguă',heads:added.map(t=>t.head),stems:members,proof:c,prior,added,beamId,
			hypothesis:true,note:'Cerneală comună cu portativul. Limitele grinzii rămân condiționate de traseul ales.'})
	}
	fs.copyFileSync(base+'.meta.json',dir+'/'+page+'.meta.json')
	fs.writeFileSync(dir+'/'+page+'.json',JSON.stringify(input))
}
