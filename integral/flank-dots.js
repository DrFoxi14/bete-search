'use strict'
const {flanks}=require('./ink-flanks')
const {evidence}=require('./beam-lanes')
const {continuous}=require('./beam-sets')
const {sampled}=require('./anchor-cycle')

function pairs(ctx,im){
	const {r,g,rows}=ctx,{incident,ink}=evidence(ctx,im)
	const U=p=>p.x*r.frame.d[0]+p.y*r.frame.d[1]
	const V=p=>p.x*r.frame.n[0]+p.y*r.frame.n[1]
	const point=([x,y])=>({x,y})
	const out=[]
	for(const group of r.beamGroups){
		if(group.length!==2)continue
		const ss=group.map(i=>r.stems.find(s=>s.id===i))
		if(ss.some(s=>!s||s.heads.length!==1))continue
		const hs=ss.map(s=>r.heads.find(h=>h.id===s.heads[0]&&h.staff===s.staff&&h.stems.length===1&&h.stems[0]===s.id&&
			r.links.headStem.some(q=>q.headId===h.id&&q.stemId===s.id)))
		if(hs.some(h=>!h))continue
		const [a,b]=hs.sort((h,k)=>U(h)-U(k))
		const [s,t]=hs.map(h=>ss.find(v=>v.id===h.stems[0]))
		if(a.staff!==b.staff||s.beams.length!==1||t.beams.length!==2||!t.beams.includes(s.beams[0]))continue
		const [beam]=s.beams,hook=t.beams.find(i=>i!==beam)
		const linked=(id,vs)=>r.beams.some(q=>q.id===id&&q.stems.length===vs.length&&vs.every(v=>q.stems.includes(v.id)&&
			r.links.beamStem.some(l=>l.beamId===id&&l.stemId===v.id)))
		if(!linked(beam,ss)||!linked(hook,[t]))continue
		const between=p=>U(a)<U(p)&&U(p)<U(b)
		if(r.barlines.some(q=>q.staves.includes(a.staff)&&q.U>=U(a)&&q.U<=U(b)))continue
		const others=r.heads.filter(h=>h!==a&&h!==b&&h.staff===a.staff&&U(a)<=U(h)&&U(h)<=U(b))
		if(r.signals.some(q=>q.kind?.startsWith('punct')&&(q.heads?.includes(a.id)||q.stems?.includes(s.id))))continue
		const masses=g.masses.filter(m=>m.x===a.x&&m.y===a.y)
		if(masses.length!==1)continue
		const [m]=masses,options=[]
		for(const port of m.nodes)for(const e of incident[port]){
			const end=e.a===port?e.b:e.a
			if(r.signals.some(q=>q.items?.some(i=>i.kind==='contur'&&i.id===e.id)))continue
			if(!between(g.nodes[port])||U(g.nodes[end])<=U(b))continue
			const labels=e.lineIds.filter(i=>rows.get(i)?.startsWith(a.staff+'/')&&ink(i).includes(e))
			if(labels.length!==1||!continuous([sampled(e)],g.nodes,im))continue
			const lines=r.staves.find(v=>v.id===a.staff).rows
			const row=Number(rows.get(labels[0]).split('/')[1])
			const adjacent=p=>[row,row+1].includes(lines.filter(l=>V(p)>l.a+l.b*U(p)).length)
			if(!adjacent(a)||others.some(adjacent))continue
			const {points,components}=flanks(e,im)
			const parts=components.filter(c=>c.pixels.every(p=>between(point(p))))
			if(parts.length!==2)continue
			const [x,y]=parts,common=x.contacts.filter(i=>y.contacts.includes(i))
			if(!common.length)continue
			const side=c=>new Set(c.pixels.flatMap(p=>common.map(i=>Math.sign(V(point(p))-V(point(points[i]))))))
			const l=side(x),k=side(y)
			if(l.size!==1||k.size!==1||l.has(0)||k.has(0)||l.has([...k][0]))continue
			const order=c=>c.pixels.map(point).sort((a,b)=>U(a)-U(b)||V(a)-V(b)).map(q=>[U(q),V(q)])
			options.push({head:a.id,stem:s.id,next:b.id,nextStem:t.id,beam,hook,mass:m.id,port,edge:e.id,row:rows.get(labels[0]),
				flanks:(l.has(-1)?[x,y]:[y,x]).map(order)})
		}
		if(options.length===1)out.push(options[0])
	}
	return out.filter(p=>!out.some(q=>p!==q&&q.edge===p.edge)).sort((a,b)=>a.head-b.head)
}
module.exports={pairs}
