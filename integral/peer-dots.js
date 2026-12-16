'use strict'
const {isolated}=require('./chord-dots')
const sorted=a=>[...a].sort((a,b)=>a-b)
const same=(a,b)=>a.length===b.length&&new Set(a).size===a.length&&a.every(i=>b.includes(i))

// Two singly owned heads on the same set of beams have separate
// following ink components in the same exterior space. Require both.
function peers({g,r},im){
	const U=p=>p.x*r.frame.d[0]+p.y*r.frame.d[1]
	const V=p=>p.x*r.frame.n[0]+p.y*r.frame.n[1]
	const rows=r.staves.flatMap(t=>t.rows)
	const band=p=>rows.filter(l=>V(p)>l.a+l.b*U(p)).length
	const dots=r.signals.filter(t=>t.kind==='punct-ambiguu')
	const masses=g.masses.filter(m=>isolated(m,im))
	const out=[]
	for(const group of r.beamGroups){
		const stems=r.stems.filter(s=>group.includes(s.id))
		if(stems.length!==group.length||stems.some(s=>s.staff!==stems[0].staff))continue
		const sites=[]
		for(const s of stems){
			if(s.heads.length!==1||!s.beams.length||s.beamCount!==s.beams.length)continue
			if(!same(s.beams,r.links.beamStem.filter(t=>t.stemId===s.id).map(t=>t.beamId)))continue
			const h=r.heads.find(h=>h.id===s.heads[0])
			if(!h||h.staff!==s.staff||!same(h.stems,[s.id])||!r.links.headStem.some(q=>q.headId===h.id&&q.stemId===s.id))continue
			const staff=r.staves.find(t=>t.id===s.staff)
			const side=staff.rows.filter(l=>V(h)>l.a+l.b*U(h)).length
			if(side&&side!==staff.rows.length)continue
			const start=U(h),stop=Math.min(...r.heads.filter(q=>q.staff===s.staff&&q!==h&&U(q)>=start).map(U),
				...r.barlines.filter(t=>t.staves.includes(s.staff)&&t.U>=start).map(t=>t.U))
			if(!Number.isFinite(stop))continue
			const space=band(h),inside=p=>start<U(p)&&U(p)<stop&&band(p)===space
			if(g.nodes.some(n=>!n.degree&&!n.masses.length&&inside(n)))continue
			const ms=masses.filter(inside)
			if(ms.length!==1)continue
			const [m]=ms
			if(r.symbols.some(t=>t.masses?.includes(m.id))||r.heads.some(q=>q.x===m.x&&q.y===m.y))continue
			if(!r.unexplained.some(t=>t.kind==='masă'&&t.id===m.id&&!t.class&&!t.touches.stems.length&&!t.touches.heads.length))continue
			const claims=r.signals.filter(t=>t.items?.some(q=>q.kind==='masă'&&q.id===m.id))
			const local=dots.filter(t=>t.stems?.includes(s.id)||t.heads?.includes(h.id))
			const anchor=local.length===1&&claims.length===1&&local[0]===claims[0]&&local[0].dots===1&&
				same(local[0].heads,[h.id])&&same(local[0].stems,[s.id])&&local[0].items.length===1
			if(!anchor&&(claims.length||local.length))continue
			sites.push({stem:s.id,head:h.id,space,beams:sorted(s.beams),mass:m.id,anchor})
		}
		for(const t of sites.filter(q=>!q.anchor)){
			const match=sites.filter(q=>q.anchor&&q.mass!==t.mass&&q.space===t.space&&same(q.beams,t.beams))
			if(match.length!==1)continue
			const [peer]=match
			if(!t.beams.every(i=>r.beams.some(b=>b.id===i&&b.stems.includes(t.stem)&&b.stems.includes(peer.stem))))continue
			out.push({...t,peer})
		}
	}
	return out.filter(p=>!out.some(q=>q!==p&&(p.mass===q.mass||p.peer.mass===q.peer.mass||p.head===q.head))).sort((a,b)=>a.head-b.head)
}
module.exports={peers}
