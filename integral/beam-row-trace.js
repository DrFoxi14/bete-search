'use strict'
const {span}=require('./bridge-path')
const {supported}=require('./anchor-cycle')
const ends=e=>[e.a,e.b]
const sorted=a=>[...new Set(a)].sort((a,b)=>a-b)
const at=(n,p)=>p&&n.x===p[0]&&n.y===p[1]
const route=p=>p.route.flatMap(a=>a.edges)
const same=(a,b)=>sorted(a).join()===sorted(b).join()
function hooks({g,r,rows,edges},im){
	const out=[]
	const valid=es=>supported(es,g.nodes,im)
	const walk=o=>[...new Set(o.lineIds.flatMap(i=>edges.get(i)))]
	for(const b of r.beams){
		if(b.lineIds.length||b.edges?.length||b.stems.length<2)continue
		const groups=r.beamGroups.filter(a=>a.some(i=>b.stems.includes(i)))
		if(groups.length!==1||!b.stems.every(i=>groups[0].includes(i)))continue
		const [group]=groups,sites=r.stems.filter(s=>b.stems.includes(s.id)).sort((a,b)=>a.id-b.id)
		if(sites.length!==b.stems.length||!sites.every(s=>s.beams.includes(b.id)&&s.staff===sites[0].staff))continue
		if(!same(b.stems,r.links.beamStem.filter(t=>t.beamId===b.id).map(t=>t.stemId)))continue
		const competing=r.signals.some(t=>t.kind==='grindă-ambiguă'&&t.readings?.includes('fără grindă')&&b.stems.every(i=>t.stems.includes(i)))
		if(!competing)continue
		const tips=[[b.x1,b.y1],[b.x2,b.y2]].map(p=>g.nodes.find(n=>at(n,p))?.id)
		if(tips.includes(undefined)||tips[0]===tips[1])continue
		const paths=[]
		for(const [line,row] of rows){
			if(!row.startsWith(sites[0].staff+'/'))continue
			const es=edges.get(line)
			if(!tips.every(v=>es.some(e=>ends(e).includes(v))))continue
			const path=span(es,tips)
			if(path&&valid(route(path)))paths.push({line,path})
		}
		if(paths.length!==1)continue
		const [{line,path}]=paths,rail=route(path),arms=[]
		for(const s of sites){
			const shaft=walk(s).filter(e=>!rail.includes(e))
			const free=sorted(shaft.flatMap(ends)).filter(v=>at(g.nodes[v],s.freePoint))
			if(free.length!==1||path.vertices.includes(free[0]))break
			const branches=path.vertices.map(v=>span(shaft,[v,free[0]])).filter(Boolean)
			if(branches.length!==1||!valid(route(branches[0])))break
			const arm=branches[0],joint=arm.vertices.find(v=>v!==free[0]&&path.vertices.includes(v))
			if(arm.vertices.some(v=>at(g.nodes[v],s.headPoint)))break
			arms.push({stem:s.id,joint,tip:free[0],edges:sorted(route(arm).map(e=>e.id))})
		}
		if(arms.length!==sites.length||sorted(arms.map(a=>a.joint)).length!==arms.length)continue
		const others=r.beams.filter(t=>t!==b&&t.stems.some(i=>group.includes(i)))
		if(others.some(t=>!t.stems.every(i=>group.includes(i))||!t.lineIds.length))continue
		const parts=others.map(t=>sorted(t.stems))
		if(parts.flat().length!==sorted(parts.flat()).length)continue
		if(others.length&&!group.every(i=>parts.flat().includes(i)))continue
		const loops=[]
		// Record a competing pendant-loop reading only when it has no
		// independent shaft outside the staff and terminates on a beam interior.
		for(const t of others){
			const es=walk(t)
			for(const id of t.stems.filter(i=>!b.stems.includes(i))){
				const s=r.stems.find(q=>q.id===id)
				if(!s||s.heads.length!==1||s.beams.length!==1)continue
				const h=r.heads.find(q=>q.id===s.heads[0])
				if(!h?.hollow||!same(h.stems,[id])||!r.signals.some(q=>q.kind==='contradicție-umplere'&&q.heads?.includes(h.id)))continue
				const shaft=walk(s),a=g.nodes.find(n=>at(n,s.headPoint)),v=g.nodes.find(n=>at(n,s.freePoint))
				if(!a||!v||!shaft.every(e=>e.lineIds.some(i=>rows.has(i))))continue
				const leg=shaft.filter(e=>ends(e).includes(a.id)&&ends(e).includes(v.id))
				const ring=g.edges.filter(e=>e.a===a.id&&e.b===a.id)
				const crossings=es.filter(e=>ends(e).includes(v.id))
				if(leg.length!==1||ring.length!==1||crossings.length!==2||!valid([...crossings,...leg,...ring]))continue
				if(g.edges.some(e=>ends(e).includes(a.id)&&!leg.includes(e)&&!ring.includes(e)))continue
				const faces=g.faces.filter(f=>same(f.boundary.edges,[leg[0].id,ring[0].id])&&f.runs.some(([y,l,z])=>
					y===Math.round(h.y)&&l<=Math.round(h.x)&&Math.round(h.x)<=z))
				if(faces.length!==1||r.unexplained.some(u=>u.touches.heads.includes(h.id)||u.touches.stems.includes(id)))continue
				if(r.links.accidentalHead.some(u=>u.head===h.id)||r.symbols.some(u=>u.head===h.id||u.heads?.includes(h.id)))continue
				const anchors=arms.filter(q=>t.stems.includes(q.stem)&&es.some(e=>ends(e).includes(q.tip)))
				const through=anchors.some(x=>anchors.some(y=>{
					if(x===y)return false
					const p=span(es,[x.tip,y.tip])
					return p&&p.vertices.includes(v.id)&&valid(route(p))
				}))
				if(through)loops.push({stem:id,head:h.id,beam:t.id,face:faces[0].id,leg:leg[0].id,ring:ring[0].id,vertex:v.id})
			}
		}
		if(loops.some(l=>parts.find(p=>p.includes(l.stem)).filter(i=>!loops.some(q=>q.stem===i)).length<2))continue
		out.push({beam:b.id,line,stems:sorted(group),edges:sorted(rail.map(e=>e.id)),arms,loops,
			parts:parts.map(p=>p.filter(i=>!loops.some(l=>l.stem===i)))})
	}
	return out.filter(p=>!out.some(q=>p!==q&&p.stems.some(i=>q.stems.includes(i))))
}
function merge({r},proof){
	const {beam,stems,parts,loops}=proof
	const removed=loops.map(t=>t.stem),heads=loops.map(t=>t.head)
	const sites=r.stems.filter(s=>stems.includes(s.id))
	const notes=r.heads.filter(h=>h.stems.some(i=>stems.includes(i)))
	const records=r.unexplained.filter(u=>u.touches.beams.includes(beam))
	const disagreements=r.disagree.filter(u=>u.touches.beams.includes(beam)||u.touches.stems.some(i=>removed.includes(i))||
		u.touches.heads.some(i=>heads.includes(i)))
	const signals=r.signals.filter(t=>t.stems?.some(i=>removed.includes(i))||t.heads?.some(i=>heads.includes(i)))
	const before=structuredClone({sites,notes,records,signals,disagreements,bars:r.beams.filter(b=>b.id===beam||loops.some(l=>l.beam===b.id)),
		order:{stems:r.stems.map(s=>s.id),heads:r.heads.map(h=>h.id),beams:r.beams.map(b=>b.id),
			signals:signals.map(t=>r.signals.indexOf(t))},groups:r.beamGroups,hs:r.links.headStem,sb:r.links.beamStem})
	r.beams=r.beams.filter(b=>b.id!==beam)
	for(const b of r.beams)if(loops.some(l=>l.beam===b.id)){
		b.stems=b.stems.filter(i=>!removed.includes(i))
		b.hypothesis=true
	}
	r.stems=r.stems.filter(s=>!removed.includes(s.id))
	r.heads=r.heads.filter(h=>!heads.includes(h.id))
	r.links.beamStem=r.links.beamStem.filter(t=>t.beamId!==beam&&!removed.includes(t.stemId))
	r.links.headStem=r.links.headStem.filter(t=>!removed.includes(t.stemId))
	r.beamGroups=r.beamGroups.filter(g=>!g.some(i=>stems.includes(i))).concat(parts)
	for(const u of records)u.touches.beams=u.touches.beams.filter(i=>i!==beam)
	for(const u of disagreements){
		u.touches.beams=u.touches.beams.filter(i=>i!==beam)
		u.touches.stems=u.touches.stems.filter(i=>!removed.includes(i))
		u.touches.heads=u.touches.heads.filter(i=>!heads.includes(i))
	}
	for(const s of sites){
		s.beams=s.beams.filter(i=>i!==beam)
		if(s.beamCount!==s.beams.length)s.alternatives=[...s.alternatives||[],{beamCount:s.beamCount,source:'traseu pe portativ'}]
		s.beamCount=s.beams.length
		s.hypothesis=true
	}
	for(const h of notes){
		h.duration=null
		h.hypothesis=true
	}
	r.signals=r.signals.filter(t=>!signals.includes(t))
	r.signals.push({kind:'grindă-ambiguă',source:'beam-row-trace',proof,before,hypothesis:true,
		stems:stems.filter(i=>!removed.includes(i)),heads:notes.filter(h=>!heads.includes(h.id)).map(h=>h.id),
		note:'Punte pe portativ, cu tije care continuă dincolo de intersecții. Interpretarea comună rămâne posibilă.'})
}
module.exports={hooks,merge}
