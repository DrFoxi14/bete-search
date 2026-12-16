'use strict'
const fs=require('fs')
const {pages}=require('../data/muscima-pp/splits.json').waves.v1
const {decodeGray}=require('../tools/muscima/png')
const {index}=require('./cross-index')
const {beam}=require('./beam-record')
const {prior,name,detect}=require('./beam-stages').select('beam-ladder')
const root='data/int-results/integral-',dir=root+name
fs.mkdirSync(dir,{recursive:true})
for(const page of pages){
	const base=root+prior+'/'+page
	const input=JSON.parse(fs.readFileSync(base+'.json','utf8')),ctx=index(input),{r}=ctx
	for(const c of detect(ctx,decodeGray('data/muscima-pp/images/'+page+'.png'))){
		const {g}=ctx,conflicts=r.ownershipConflicts||[]
		let stem=1+Math.max(-1,...r.stems.map(s=>s.id),...conflicts.flatMap(t=>t.stems))
		let head=1+Math.max(-1,...r.heads.map(h=>h.id),...conflicts.map(t=>t.head))
		const id=1+Math.max(-1,...r.beams.map(b=>b.id))
		const stems=r.stems.filter(s=>[c.anchor,c.replace].includes(s.id))
		const heads=r.heads.filter(h=>[c.head,c.peer].includes(h.id))
		const links=r.links.headStem.filter(t=>[c.head,c.peer].includes(t.headId))
		const before=structuredClone({stems,heads,links,records:[]})
		const points=g.edges.find(e=>e.id===c.branch).points.slice().sort((a,b)=>a[0]-b[0]||a[1]-b[1])
		const mean=j=>points.reduce((s,p)=>s+p[j],0)/points.length
		const positions=[...c.masses.map(i=>g.masses[i]),{x:mean(0),y:mean(1)},c.twig]
		const members=[],owners=[]
		for(const [i,p] of positions.entries()){
			const peer=i===positions.length-2
			const sid=!i?c.anchor:peer?c.replace:stem++,hid=!i?c.head:peer?c.peer:head++
			members.push(sid)
			owners.push(hid)
			const h={id:hid,x:p.x,y:p.y,staff:c.staff,stems:[sid],size:[0,0],duration:null,hypothesis:true,alternatives:[{fill:'unresolved'}]}
			const link={headId:hid,stemId:sid,hypothesis:true,contact:'detached'}
			if(!i||peer){
				r.heads[r.heads.findIndex(t=>t.id===hid)]=h
				r.links.headStem[r.links.headStem.findIndex(t=>t.headId===hid)]=link
			}else{
				r.heads.push(h)
				r.links.headStem.push(link)
			}
			let s=r.stems.find(t=>t.id===sid)
			if(i){
				const a=c.links[i-1],{x:x1,y:y1}=g.nodes[a.end],{x:x2,y:y2}=g.nodes[a.tip]
				const fresh={id:sid,lineId:a.line,lineIds:[a.line],staff:c.staff,x1,y1,x2,y2,headPoint:[x1,y1],freePoint:[x2,y2],
					edges:a.edges,heads:[hid],alternatives:[],beams:[]}
				if(peer)r.stems[r.stems.indexOf(s)]=fresh
				else r.stems.push(fresh)
				s=fresh
			}
			s.hypothesis=true
			s.alternatives.push({source:'grindă-ambiguă',beamCount:0},{source:'grindă-ambiguă',beamCount:1})
			s.beams.push(id,id+1)
			s.beamCount=2
		}
		r.beamGroups.push(members)
		const tracks=[c.outer,c.inner]
		for(const [i,t] of tracks.entries()){
			r.beams.push({...beam(ctx.raw,id+i,t.line,members),edges:t.edges})
			for(const j of members)r.links.beamStem.push({stemId:j,beamId:id+i,contact:i&&j===c.anchor?'mass':'joint',hypothesis:true})
		}
		const items=[]
		for(const [i,t] of r.unexplained.entries()){
			const beams=tracks.flatMap((b,j)=>t.edges?.some(e=>b.edges.includes(e))?[id+j]:[])
			const shafts=c.links.flatMap((a,j)=>t.edges?.some(e=>a.edges.includes(e))?[members[j+1]]:[])
			const attached=positions.flatMap((p,j)=>t.kind==='masă'&&p.id===t.id?[owners[j]]:[])
			if(t.edges?.includes(c.twig.edge))attached.push(owners.at(-1))
			if(!beams.length&&!shafts.length&&!attached.length)continue
			before.records.push({key:'unexplained',i,t:structuredClone(t)})
			t.touches.heads=[...t.touches.heads.filter(k=>k!==c.head),...attached]
			t.touches.stems=[...new Set([...t.touches.stems,...shafts])]
			t.touches.beams.push(...beams)
			if(t.edges?.includes(c.twig.edge))delete t.class
			items.push({kind:t.kind,id:t.id})
		}
		for(const [i,t] of r.signals.entries()){
			if(t.kind!=='umplere-ambiguă'||t.heads?.length!==1||t.heads[0]!==c.head)continue
			before.records.push({key:'signals',i,t})
			r.signals[i]={kind:t.kind,heads:t.heads,stems:t.stems,readings:t.readings,hypothesis:true,
				note:'Umplerea rămâne deschisă. Fețele de la contactul grinzilor aparțin interpretării anterioare.'}
		}
		r.signals.push({kind:'grindă-ambiguă',heads:owners,stems:members,beams:[id,id+1],hypothesis:true,
			proof:c,before,items,reservedLines:[c.twig.line,...stems.find(t=>t.id===c.replace).lineIds],
			note:'Trasee legate în aceeași ordine. Capetele sunt separate fizic de tije. Umplerea și durata rămân deschise.'})
	}
	fs.copyFileSync(base+'.meta.json',dir+'/'+page+'.meta.json')
	fs.writeFileSync(dir+'/'+page+'.json',JSON.stringify(input))
}
