'use strict'
const {continuous}=require('./beam-sets')

// Does removing the shared staff contacts separate the beam from the tip?
function separates(edges,beam,tip,rows,common){
	function reachesBeam(block){
		const reach=new Set([tip])
		for(const v of reach)for(const e of edges){
			if(e.a!==v&&e.b!==v)continue
			if(e.lineIds.includes(beam))return true
			if(!block||!e.lineIds.some(i=>common.includes(rows.get(i))))reach.add(e.a===v?e.b:e.a)
		}
		return false
	}
	return reachesBeam(false)&&!reachesBeam(true)
}
function anchors({res,relations:r},im){
	const g=res.graph
	const rows=new Map(r.staves.flatMap(t=>t.rows.flatMap((row,i)=>row.lineIds.map(id=>[id,t.id+'/'+i]))))
	const used=new Set([...r.stems,...r.barlines,...r.beams].flatMap(t=>t.lineIds))
	const free=new Map(res.lines.filter(l=>!rows.has(l.id)&&!used.has(l.id)).map(l=>[l.id,l]))
	const edges=new Map(res.lines.map(l=>[l.id,[]])),shared=new Map(res.lines.map(l=>[l.id,new Set()]))
	for(const e of g.edges)for(const id of e.lineIds){
		edges.get(id).push(e)
		for(const j of e.lineIds)if(j!==id)shared.get(id).add(j)
	}
	const cuts=i=>new Set([...shared.get(i)].filter(k=>rows.has(k)).map(k=>rows.get(k)))
	const ends=i=>[...new Set(edges.get(i).filter(e=>!e.lineIds.some(k=>rows.has(k))).flatMap(e=>[e.a,e.b]).filter(v=>g.nodes[v].degree===1))]
	const out=[]
	function add(kind,staff,line,beams,mass,anchor){
		const m=g.masses[mass],xy=[Math.round(m.x),Math.round(m.y)]
		const inside=(x,y)=>m.runs.some(([j,a,b])=>j===y&&x>=a&&x<=b)
		if(!inside(...xy)||!im.v[xy[1]*im.width+xy[0]])return
		if(r.heads.some(h=>inside(Math.round(h.x),Math.round(h.y))))return
		out.push({kind,staff,beams,anchor,notes:[{staff,line,mass,xy,attached:beams}]})
	}
	// A staff primitive may simultaneously carry a stem between two
	// distinct beam contacts and a mass with a single attachment.
	for(const group of r.beamGroups){
		const beams=r.beams.filter(b=>b.stems.some(i=>group.includes(i)))
		if(beams.length<2||beams.some(b=>!b.stems.every(i=>group.includes(i))))continue
		const orig=group.map(i=>r.stems.find(s=>s.id===i))
		if(!orig.length||orig.some(s=>s.staff!==orig[0].staff||!s.heads.length))continue
		for(const [line,k] of rows){
			if(used.has(line)||!k.startsWith(orig[0].staff+'/'))continue
			const attached=beams.filter(b=>shared.get(line).has(b.lineId))
			if(attached.length<2||!continuous(edges.get(line),g.nodes,im))continue
			const masses=new Set(edges.get(line).flatMap(e=>[...g.nodes[e.a].masses,...g.nodes[e.b].masses]))
			if(masses.size!==1||new Set(attached.map(b=>b.lineId)).size!==attached.length)continue
			if(attached.some(b=>r.beams.some(t=>t!==b&&t.lineId===b.lineId)))continue
			const [mass]=masses
			if(g.masses[mass].nodes.length!==1)continue
			add('shared-row',orig[0].staff,line,attached.map(b=>b.lineId),mass)
		}
	}
	for(const s of r.stems){
		if(s.heads.length!==1||s.beams.length||s.beamCount||s.lineIds.length!==1||r.beamGroups.some(a=>a.includes(s.id)))continue
		const a=s.lineId
		for(const b of shared.get(a)){
			if(!free.has(b))continue
			for(const t of shared.get(b)){
				if(!free.has(t)||shared.get(a).has(t))continue
				const common=[...cuts(a)].filter(k=>cuts(t).has(k)&&k.startsWith(s.staff+'/'))
				if(!common.length||common.every(k=>cuts(b).has(k))||ends(t).length!==1)continue
				if(![a,b,t].every(i=>continuous(edges.get(i),g.nodes,im)))continue
				if(edges.get(t).filter(e=>e.lineIds.includes(b)).length!==1)continue
				const [tip]=ends(t),ms=g.nodes[tip].masses
				if(ms.length!==1||!separates(edges.get(t),b,tip,rows,common))continue
				add('anchor',s.staff,t,[b],ms[0],s.id)
			}
		}
	}
	out.push(...require('./anchor-cycle').cycles(g,edges,free,rows,im))
	const supports=p=>[...p.beams,...p.notes.flatMap(n=>[n.line,n.extension]).filter(i=>i!==undefined)]
	return out.filter(p=>!out.some(q=>q!==p&&(
		p.notes.some(n=>n.mass!==undefined&&q.notes.some(t=>t.mass===n.mass))||
		(p.anchor!==undefined&&p.anchor===q.anchor)||supports(p).some(i=>supports(q).includes(i)))))
}
module.exports={anchors,separates}
