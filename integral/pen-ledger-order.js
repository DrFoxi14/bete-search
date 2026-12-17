'use strict'
const {supported}=require('./anchor-cycle')
function candidates({res,relations:r},im){
	const g=res.graph,out=[]
	const U=p=>p.x*r.frame.d[0]+p.y*r.frame.d[1]
	const V=p=>p.x*r.frame.n[0]+p.y*r.frame.n[1]
	const ledgers=r.unexplained.filter(t=>t.class==='linie-suplimentară'&&t.ledgerHeads?.length&&t.edges?.length)
	const ink=t=>t.edges.every(i=>supported([g.edges[i]],g.nodes,im))
	const samples=t=>t.edges.flatMap(i=>g.edges[i].points.map(([x,y])=>({x,y})))
	for(const s of r.stems){
		if(s.heads.length<2)continue
		const staff=r.staves.find(t=>t.id===s.staff)
		const hs=s.heads.map(i=>r.heads.find(h=>h.id===i))
		if(!staff||hs.some(h=>h?.staff!==s.staff||h.stems.length!==1||h.stems[0]!==s.id))continue
		const local=ledgers.filter(t=>t.ledgerHeads.every(i=>s.heads.includes(i)))
		for(const side of [-1,1]){
			const row=side<0?staff.rows[0]:staff.rows.at(-1)
			const D=p=>side*(V(p)-row.a-row.b*U(p))
			for(const t of local){
				const pts=samples(t)
				if(!pts.length||!pts.every(p=>D(p)>0))continue
				const before=hs.filter(h=>t.ledgerHeads.includes(h.id)&&pts.every(p=>D(p)>D(h)))
				const beyond=hs.filter(h=>pts.every(p=>D(p)<D(h)))
				if(before.length!==1||!beyond.length||!ink(t))continue
				// An independent crossing farther along this same chord.
				const far=Math.max(...pts.map(D))
				const witness=local.find(u=>u!==t&&u.ledgerHeads.every(i=>beyond.some(h=>h.id===i))&&
					u.touches?.stems.includes(s.id)&&samples(u).every(p=>D(p)>far)&&ink(u))
				out.push({staff:s.staff,stem:s.id,side,id:t.id,edges:t.edges,inner:before[0].id,
					beyond:beyond.map(h=>h.id),prior:t.ledgerHeads,witness:witness?.id??null})
			}
		}
	}
	return out
}
module.exports={candidates}

// A pair of disconnected ink components straddling the perimeter can
// invalidate a unique owner without establishing a second musical event.
function divided({res,relations:r},im){
	const g=res.graph,out=[]
	const U=p=>p.x*r.frame.d[0]+p.y*r.frame.d[1]
	const V=p=>p.x*r.frame.n[0]+p.y*r.frame.n[1]
	for(const signal of r.signals){
		if(signal.kind!=='punct-ambiguu'||signal.heads?.length!==1)continue
		const h=r.heads.find(h=>h.id===signal.heads[0])
		if(h?.stems.length!==1)continue
		const s=r.stems.find(s=>s.id===h.stems[0]),staff=r.staves.find(t=>t.id===h.staff)
		if(!staff||s?.heads.length!==1||s.heads[0]!==h.id||s.staff!==h.staff||!s.headPoint)continue
		const dots=signal.items.filter(t=>t.kind==='masă').map(t=>g.masses[t.id])
		if(dots.length!==2||dots.some(m=>m.nodes.length||U(m)<=U(h)||!m.runs.length||
			m.runs.some(([y,l,z])=>{for(let x=l;x<=z;x++)if(!im.v[y*im.width+x])return true})))continue
		for(const side of [-1,1]){
			const row=side<0?staff.rows[0]:staff.rows.at(-1)
			const D=p=>side*(V(p)-row.a-row.b*U(p))
			const [x,y]=s.headPoint
			if(D({x,y})>=0||D(h)<=0||D(dots[0])*D(dots[1])>=0)continue
			const fragments=r.unexplained.filter(t=>t.class==='linie-suplimentară'&&t.ledgerHeads?.length===1&&t.ledgerHeads[0]===h.id)
			if(!fragments.length||!fragments.every(t=>t.edges.length&&t.edges.every(i=>{
				const e=g.edges[i]
				return e.points.every(([x,y])=>D({x,y})>D(h))&&supported([e],g.nodes,im)
			})))continue
			out.push({staff:h.staff,stem:s.id,side,inner:h.id,dots:dots.map(m=>m.id),ids:fragments.map(t=>t.id)})
		}
	}
	return out
}
module.exports.divided=divided
