'use strict'
const {evidence}=require('./beam-lanes')
const {singlePath}=require('./chord-path')
const ends=e=>[e.a,e.b]
const point=([x,y])=>({x,y})
const ids=es=>es.map(e=>e.id).sort((a,b)=>a-b)
const unique=a=>[...new Set(a)]
function opposed(ctx,im){
	const {g,r,isolated,free}=ctx
	const {byId,ink,incident,valid,strokes}=evidence(ctx,im)
	const U=p=>p.x*r.frame.d[0]+p.y*r.frame.d[1]
	const V=p=>p.x*r.frame.n[0]+p.y*r.frame.n[1]
	const between=(x,a,b)=>(x-a)*(x-b)<0
	const claimed=new Set(r.symbols.flatMap(t=>t.edges||[]))
	const open=new Set(strokes.filter(t=>!t.class).flatMap(t=>t.edges))
	const masses=r.unexplained.filter(t=>t.kind==='masă'&&!t.class&&!t.touches.heads.length&&!t.touches.stems.length)
		.map(t=>g.masses[t.id]).filter(m=>!m.holes&&!r.symbols.some(z=>z.masses?.includes(m.id))&&
			!r.signals.some(z=>z.masses?.includes(m.id)||z.items?.some(t=>t.kind==='masă'&&t.id===m.id)))
	const options=[]
	for(const s of isolated){
		if(s.heads.length!==1||!s.headPoint||!s.freePoint)continue
		const h=r.heads.find(t=>t.id===s.heads[0]),staff=r.staves.find(t=>t.id===s.staff)
		if(!staff||!h||h.stems.length!==1||h.stems[0]!==s.id||h.staff!==s.staff)continue
		const signals=r.signals.filter(t=>t.heads?.includes(h.id)||t.stems?.includes(s.id))
		if(!signals.some(t=>['cap-prin-gol','tijă-curată-gol'].includes(t.kind)&&t.heads?.includes(h.id)&&t.stems?.includes(s.id)))continue
		if(signals.some(t=>!['cap-prin-gol','tijă-curată-gol','punct-ambiguu'].includes(t.kind)||t.heads?.length!==1||t.stems?.length!==1))continue
		if(r.links.accidentalHead.some(t=>t.head===h.id))continue
		const links=r.links.headStem.filter(t=>t.stemId===s.id||t.headId===h.id)
		if(links.length!==1||links[0].stemId!==s.id||links[0].headId!==h.id)continue
		const a=point(s.headPoint),b=point(s.freePoint),side=Math.sign(V(b)-V(a)),D=p=>side*V(p)
		if(!side||D(h)>=D(a))continue
		const es=unique(s.lineIds.flatMap(i=>ctx.edges.get(i))),vs=unique(es.flatMap(ends))
		const contacts=[a,b].map(p=>vs.filter(i=>g.nodes[i].x===p.x&&g.nodes[i].y===p.y))
		if(contacts.some(t=>t.length!==1))continue
		const [start,tip]=contacts.flat()
		if(incident[start].length!==1)continue
		const path=singlePath(es.map(e=>({ends:ends(e),e})),start,tip)
		if(!path)continue
		const shaft=path.route.map(t=>t.e)
		if(!valid(shaft))continue
		const [near,far]=side>0?[staff.rows[0],staff.rows.at(-1)]:[staff.rows.at(-1),staff.rows[0]]
		// The old detached reading crosses one outer row. The opposite tip
		// meets the other outer row with staff ink continuing on both sides.
		const root=incident[tip].filter(e=>!shaft.includes(e)&&far.lineIds.some(i=>ink(i).includes(e)))
		if(root.length!==2||!between(U(b),...root.map(e=>U(g.nodes[ends(e).find(i=>i!==tip)])))||!valid([...shaft,...root]))continue
		const boundary=unique(near.lineIds.flatMap(ink)).filter(e=>{
			const [u,v]=ends(e).map(i=>U(g.nodes[i]))
			return between(U(h),u,v)&&between(U(a),u,v)&&e.points.every(p=>between(D(point(p)),D(h),D(a)))&&valid([e])
		})
		if(boundary.length!==1)continue
		for(const m of masses){
			if(D(m)<=D(b)||r.staves.some(t=>t!==staff&&t.rows.some(l=>between(side*(l.a+l.b*U(m)),D(b),D(m)))))continue
			const arms=m.through.map(pair=>pair.map(i=>byId.get(i))).filter(pair=>{
				if(pair.length!==2||pair.some(e=>claimed.has(e.id)||!open.has(e.id)))return false
				if(!pair[0].lineIds.some(i=>free(i)&&pair.every(e=>ink(i).includes(e))))return false
				const us=pair.map(e=>ends(e).map(i=>U(g.nodes[i])))
				if(!us.some(a=>a.every(x=>x<U(m)))||!us.some(a=>a.every(x=>x>U(m))))return false
				return between(U(b),Math.min(...us.flat()),Math.max(...us.flat()))&&pair.every(e=>e.points.every(p=>D(point(p))>D(b)))
			})
			if(arms.length!==1)continue
			const [pair]=arms,runs=m.runs.map(([y,x,z])=>({a:pair[0].a,b:pair[0].a,points:[[x,y],[z,y]]}))
			const ledgers=strokes.filter(t=>!t.class&&t.edges.length===pair.length&&pair.every(e=>t.edges.includes(e.id)))
			if(ledgers.length!==1||!ledgers[0].touches.masses.includes(m.id)||!valid([...pair,...runs]))continue
			options.push({stem:s.id,head:h.id,mass:m.id,ledger:ledgers[0].id,shaft:ids(shaft),root:ids(root),boundary:boundary[0].id,arms:ids(pair)})
		}
	}
	return options.filter(a=>!options.some(b=>a!==b&&(a.mass===b.mass||a.stem===b.stem))).sort((a,b)=>a.stem-b.stem)
}
module.exports={opposed}
