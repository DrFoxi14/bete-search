'use strict'
const {evidence}=require('./beam-lanes')
const {pixels}=require('./gap-mass')
const {continuous}=require('./beam-sets')
const {sampled}=require('./anchor-cycle')

// The staff row between the detached candidate and the shaft is
// traversed by a mass bracketed by the adjacent stems of the same beam.
// This supports a location, never a physical bridge across the gap.
function intervals(ctx,im){
	const {r,g,rows}=ctx,{incident,ink,valid}=evidence(ctx,im)
	const U=([x,y])=>x*r.frame.d[0]+y*r.frame.d[1]
	const V=([x,y])=>x*r.frame.n[0]+y*r.frame.n[1]
	const pos=i=>[g.nodes[i].x,g.nodes[i].y]
	const labels=e=>e.lineIds.filter(i=>rows.has(i)&&ink(i).includes(e)).map(i=>rows.get(i))
	const out=[]
	for(const t of r.signals){
		if(t.kind!=='cap-prin-gol'||t.stems.length!==1||t.heads.length!==1)continue
		const [head]=t.heads,[stem]=t.stems,s=r.stems.find(q=>q.id===stem)
		if(!s?.headPoint||!s.freePoint||s.beams.length!==1||s.heads.length!==1||s.heads[0]!==head)continue
		const h=r.heads.find(q=>q.id===head)
		if(h?.stems.length!==1||h.stems[0]!==stem||r.links.accidentalHead.some(q=>q.headId===head))continue
		const links=r.links.headStem.filter(q=>q.headId===head||q.stemId===stem)
		if(links.length!==1||links[0].headId!==head||links[0].stemId!==stem)continue
		if(r.signals.some(q=>q!==t&&q.heads?.includes(head)))continue
		const beam=r.beams.find(b=>b.id===s.beams[0])
		if(!beam?.stems.includes(stem))continue
		const group=r.stems.filter(q=>beam.stems.includes(q.id))
		if(group.length!==beam.stems.length||group.some(q=>q.staff!==s.staff||!q.headPoint||!q.freePoint||!q.beams.includes(beam.id)))continue
		group.sort((a,b)=>U(a.headPoint)-U(b.headPoint))
		const k=group.indexOf(s),a=group[k-1],b=group[k+1]
		if(!a||!b||!(U(a.freePoint)<U(s.freePoint)&&U(s.freePoint)<U(b.freePoint)))continue
		if(![a,s,b].every(q=>r.links.beamStem.filter(l=>l.stemId===q.id&&l.beamId===beam.id).length===1))continue
		const between=p=>U(a.headPoint)<U(p)&&U(p)<U(b.headPoint)
		if(!between([h.x,h.y]))continue
		const roots=g.nodes.filter(n=>n.x===s.headPoint[0]&&n.y===s.headPoint[1])
		if(roots.length!==1||roots[0].masses.length)continue
		const root=roots[0].id,shaft=[...new Set(s.lineIds.flatMap(ink))]
		const levels=new Set(incident[root].flatMap(labels))
		if(levels.size!==1||!valid(shaft))continue
		const [staff,row]=[...levels][0].split('/').map(Number)
		if(staff!==s.staff)continue
		const delta=V(s.headPoint)-V(s.freePoint)
		const level=staff+'/'+(row+Math.sign(delta))
		const options=[]
		for(const u of r.unexplained){
			if(u.kind!=='masă'||!u.touches.rows.some(p=>p.join('/')===level))continue
			const m=g.masses[u.id],pts=pixels(m)
			if(!pts.length||!pts.every(between))continue
			options.push({u,m,pts})
		}
		if(options.length!==1)continue
		const [{u,m,pts}]=options
		if(u.class&&u.class!=='cap-posibil')continue
		if(u.touches.heads.length||u.touches.stems.length||u.touches.beams.length||u.touches.barlines.length)continue
		if(r.signals.some(q=>q.items?.some(i=>i.kind===u.kind&&i.id===u.id)))continue
		if(r.symbols.some(q=>q.mass===u.id||q.masses?.includes(u.id)))continue
		const ports=m.nodes.flatMap(i=>incident[i].filter(e=>labels(e).includes(level)&&!m.nodes.includes(e.a===i?e.b:e.a)).map(e=>({i,e})))
		if(ports.length!==2)continue
		const side=({i,e})=>U(pos(e.a===i?e.b:e.a))-U(pos(i))
		if(side(ports[0])*side(ports[1])>=0)continue
		if(!ports.every(({i})=>(V(pos(i))-V(s.headPoint))*delta>0&&(V([h.x,h.y])-V(pos(i)))*delta>0))continue
		const region={a:ports[0].i,b:ports[1].i,points:pts}
		if(!continuous([...ports.map(q=>sampled(q.e)),region],g.nodes,im))continue
		out.push({head,stem,root,mass:u.id,beam:beam.id,neighbors:[a.id,b.id],contactRow:level,
			support:ports.map(q=>q.e.id).sort((a,b)=>a-b),shaft:shaft.map(e=>e.id).sort((a,b)=>a-b)})
	}
	return out.filter(p=>!out.some(q=>q!==p&&(q.mass===p.mass||q.head===p.head))).sort((a,b)=>a.stem-b.stem)
}
module.exports={intervals}
