'use strict'
const {primitives}=require('./pen-motifs')
const {supported}=require('./anchor-cycle')
const {pixels}=require('./gap-mass')
const only=a=>a.length===1?a[0]:undefined
function candidates({res,relations:r},im){
	const g=res.graph,{at,edges}=primitives(res),out=[]
	const arms=n=>at.get(n.id)||[],other=(n,e)=>g.nodes[e.a+e.b-n.id]
	const leaf=n=>n.degree===1&&!n.masses.length
	const pair=(n,a,b)=>n.through.some(p=>p.includes(a.id)&&p.includes(b.id))
	const U=p=>p.x*r.frame.d[0]+p.y*r.frame.d[1]
	const used=new Set(r.signals.flatMap(t=>(t.items||[]).map(i=>i.kind+i.id)))
	const free=r.unexplained.filter(t=>!t.class&&!used.has(t.kind+t.id)&&t.assignedStem==null&&
		!['heads','stems','beams','barlines'].some(k=>t.touches?.[k]?.length))
	const point=([x,y])=>({x,y})
	for(const st of r.staves){
		const row=es=>st.rows.some(q=>es.every(e=>edges.get(e.id).some(k=>q.lineIds.includes(k))))
		const stems=r.stems.filter(s=>s.staff===st.id&&s.heads.length===1&&s.freePoint&&s.headPoint)
		const head=s=>r.heads.find(h=>h.id===s.heads[0]&&!h.hollow&&only(h.stems)===s.id)
		const loose=free.filter(t=>t.staves.includes(st.id))
		for(const beam of r.beams.filter(b=>b.stems.length===2)){
			const ss=stems.filter(s=>beam.stems.includes(s.id)).sort((a,b)=>U(point(a.freePoint))-U(point(b.freePoint)))
			if(ss.length!==2||!ss.every(s=>head(s)&&only(s.beams)===beam.id&&s.beamCount===1&&!s.alternatives?.length))continue
			const [a,b]=ss,h=head(a),k=head(b)
			if(r.signals.some(t=>t.kind==='punct-ambiguu'&&t.stems.some(i=>beam.stems.includes(i))))continue
			if(r.heads.some(q=>q.staff===st.id&&U(h)<U(q)&&U(q)<U(k))||r.barlines.some(q=>q.staves.includes(st.id)&&U(h)<q.U&&q.U<U(k)))continue
			const target=only(g.masses.filter(m=>m.x===k.x&&m.y===k.y))
			if(!target)continue
			const dot=only(loose.filter(t=>t.kind==='masă').map(t=>g.masses[t.id]).filter(m=>{
				if(m.holes||m.nodes.length!==2||m.through.length!==1||!(U(h)<U(m)&&U(m)<U(k)))return false
				const pass=m.through[0].map(i=>g.edges[i])
				return row(pass)&&pass.some(e=>target.nodes.includes(e.a)||target.nodes.includes(e.b))&&
					!r.symbols.some(t=>t.masses?.includes(m.id))&&pixels(m).every(([x,y])=>im.v[y*im.width+x])
			}))
			if(!dot)continue
			for(const t of loose.filter(t=>t.kind==='trăsătură'&&t.edges.length===1)){
				const e=g.edges[t.edges[0]]
				if(![g.nodes[e.a],g.nodes[e.b]].every(n=>leaf(n)&&U(point(a.freePoint))<U(n)&&U(n)<U(point(b.freePoint))))continue
				const face=only(g.faces.filter(f=>f.boundary.edges.includes(e.id)&&ss.every(s=>f.boundary.edges.some(i=>edges.get(i).some(l=>s.lineIds.includes(l))))))
				if(!face||!supported([e],g.nodes,im)||r.symbols.some(q=>q.edges?.includes(e.id)))continue
				out.push({kind:'branch',staff:st.id,parent:beam.id,stem:b.id,first:a.id,head:h.id,dot:dot.id,edges:[e.id],strokes:[t.id]})
			}
		}
		for(const s of stems.filter(s=>head(s)&&!s.beams.length&&!s.beamCount)){
			const signal=only(r.signals.filter(t=>t.kind==='steag-ambiguu'&&t.stems.includes(s.id)))
			if(!signal||signal.flags!==1||only(signal.stems)!==s.id||!signal.items?.every(q=>q.kind==='trăsătură'))continue
			const items=signal.items.map(i=>r.unexplained.find(t=>t.kind===i.kind&&t.id===i.id))
			const es=items.flatMap(t=>t.edges.map(i=>g.edges[i]))
			const j=only(g.nodes.filter(n=>n.x===s.freePoint[0]&&n.y===s.freePoint[1]))
			if(!j||j.degree!==5||j.masses.length)continue
			const inner=only(arms(j).filter(e=>es.includes(e)&&leaf(other(j,e))))
			const arc=only(arms(j).filter(e=>es.includes(e)&&e!==inner))
			if(!inner||!arc||!pair(j,inner,arc))continue
			const outer=[arc]
			let n=other(j,arc)
			while(n.degree===2&&!n.masses.length){
				const next=only(arms(n).filter(e=>es.includes(e)&&!outer.includes(e)))
				if(!next)break
				outer.push(next)
				n=other(n,next)
			}
			const bridge=only(arms(j).filter(e=>other(j,e)===n))
			const tail=only(arms(n).filter(e=>es.includes(e)&&leaf(other(n,e))))
			if(!bridge||!tail||n.degree!==4||!row([bridge])||!arms(j).some(e=>e!==bridge&&pair(j,e,bridge)))continue
			outer.push(tail)
			if(es.length!==outer.length+1||!supported([...es,bridge],g.nodes,im))continue
			if(!g.faces.some(f=>[...outer,bridge].every(e=>f.boundary.edges.includes(e.id))&&!f.boundary.edges.includes(inner.id)))continue
			out.push({kind:'flag',staff:st.id,stem:s.id,head:head(s).id,edges:[...es,bridge].map(e=>e.id),outer:outer.map(e=>e.id),inner:inner.id})
		}
	}
	return out.filter(p=>out.every(t=>p===t||p.stem!==t.stem&&!p.edges.some(i=>t.edges.includes(i))))
}
function apply(d,p){
	const r=d.relations,source='pen-row-pair',shared={source,hypothesis:true,proof:p}
	if(p.kind==='branch'){
		require('./pen-group-review').apply(d,p,source)
		r.signals.push({...shared,proof:{...p,kind:'dot'},kind:'punct-ambiguu',heads:[p.head],stems:[p.first],dots:1,items:[{kind:'masă',id:p.dot}]})
		return
	}
	const index=r.signals.findIndex(t=>t.kind==='steag-ambiguu'&&t.stems.includes(p.stem))
	const prior=r.signals[index]
	const signal={...shared,kind:'steag-ambiguu',heads:[p.head],stems:[p.stem]}
	function item(edge){
		const kind='trăsătură',old=r.unexplained.find(q=>q.kind===kind&&only(q.edges)===edge)
		if(old)return {kind,id:old.id}
		const id=1+Math.max(-1,...r.unexplained.map(q=>q.id))
		r.unexplained.push({id,source,kind,edges:[edge],lineIds:d.res.graph.edges[edge].lineIds,staves:[p.staff]})
		return {kind,id}
	}
	r.signals[index]={...signal,prior,flags:1,items:p.outer.map(item)}
	r.signals.push({...signal,flags:2,items:[item(p.inner)]})
}
module.exports={candidates,apply}
