'use strict'
const {primitives}=require('./pen-motifs')
const {supported}=require('./anchor-cycle')
const only=a=>a.length===1?a[0]:undefined
function candidates({res,relations:r},im){
	const g=res.graph,{at,edges}=primitives(res),out=[]
	const U=p=>p.x*r.frame.d[0]+p.y*r.frame.d[1],V=p=>p.x*r.frame.n[0]+p.y*r.frame.n[1]
	const point=([x,y])=>({x,y})
	const used=new Set(r.signals.flatMap(t=>(t.items||[]).filter(i=>i.kind==='trăsătură').map(i=>i.id)))
	const strokes=r.unexplained.filter(t=>t.kind==='trăsătură'&&t.edges.length===1&&!used.has(t.id)&&!t.class&&t.assignedStem==null&&
		!r.symbols.some(q=>q.edges?.includes(t.edges[0]))&&!['heads','stems','beams','barlines'].some(k=>t.touches?.[k]?.length))
	const dot=s=>r.signals.some(t=>t.kind==='punct-ambiguu'&&only(t.stems)===s.id)
	const head=s=>r.heads.find(h=>h.id===only(s.heads)&&only(h.stems)===s.id&&h.hollow===false)
	for(const beam of r.beams){
		if(beam.stems.length<3)continue
		const ss=beam.stems.map(i=>r.stems.find(s=>s.id===i))
		if(ss.some(s=>!s?.freePoint||!s.headPoint||!s.beams.includes(beam.id)||s.staff!==ss[0].staff))continue
		ss.sort((a,b)=>U(point(a.freePoint))-U(point(b.freePoint)))
		const st=r.staves.find(t=>t.id===ss[0].staff)
		if(!st)continue
		for(let i=1;i<ss.length;i++){
			const a=ss[i-1],b=ss[i]
			if(!dot(a)||dot(b)||![a,b].every(s=>head(s)&&s.beamCount===1&&s.beams.length===1&&!s.alternatives?.length))continue
			const lo=U(point(a.freePoint)),hi=U(point(b.freePoint))
			if(r.barlines.some(t=>t.staves.includes(st.id)&&lo<=t.U&&t.U<=hi))continue
			const sign=Math.sign(V(point(b.freePoint))-V(point(b.headPoint)))
			for(const t of strokes.filter(t=>t.staves.includes(st.id))){
				const e=g.edges[t.edges[0]],tips=[g.nodes[e.a],g.nodes[e.b]]
				if(!tips.every(n=>!n.masses.length&&lo<U(n)&&U(n)<hi&&[a,b].every(s=>
					sign*(V(n)-V(point(s.headPoint)))>0&&sign*(V(n)-V(point(s.freePoint)))<0)))continue
				const detached=tips.every(n=>n.degree===1)
				const path=[e]
				if(!detached){
					if(!tips.every(n=>n.degree===2))continue
					const row=only(st.rows.filter(q=>q.lineIds.some(k=>e.lineIds.includes(k))))
					if(!row)continue
					const sides=tips.map(n=>only(at.get(n.id).filter(q=>q!==e)))
					if(!sides.every(q=>q&&q.lineIds.some(k=>row.lineIds.includes(k))))continue
					const crossings=sides.map((q,j)=>g.nodes[q.a+q.b-tips[j].id])
					if(![a,b].every(s=>crossings.some((n,j)=>n.through.some(p=>p.includes(sides[j].id))&&
						n.through.some(p=>p.every(k=>edges.get(k).some(l=>s.lineIds.includes(l)))))))continue
					path.push(...sides)
				}
				if(!supported(path,g.nodes,im))continue
				out.push({kind:'branch',staff:st.id,stem:b.id,parent:beam.id,peer:a.id,detached,edges:[e.id],
					support:path.map(q=>q.id),strokes:[t.id]})
			}
		}
	}
	return out.filter(p=>out.every(t=>p===t||p.stem!==t.stem&&p.edges[0]!==t.edges[0]))
}
module.exports={candidates,apply:(d,p)=>require('./pen-group-review').apply(d,p,'pen-group-arm')}
