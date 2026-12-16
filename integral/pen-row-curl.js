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
	const U=p=>p.x*r.frame.d[0]+p.y*r.frame.d[1],V=p=>p.x*r.frame.n[0]+p.y*r.frame.n[1]
	const used=new Set(r.signals.flatMap(t=>(t.items||[]).map(i=>i.kind+i.id)))
	const free=r.unexplained.filter(t=>!used.has(t.kind+t.id)&&t.assignedStem==null&&
		!['heads','stems','beams','barlines'].some(k=>t.touches?.[k]?.length))
	for(const st of r.staves){
		const parts=free.filter(t=>t.staves.includes(st.id))
		const strokes=parts.filter(t=>t.kind==='trăsătură'&&!t.class&&!r.symbols.some(q=>q.edges?.some(i=>t.edges.includes(i))))
		const ids=new Set(strokes.flatMap(t=>t.edges)),unused=e=>ids.has(e.id)
		const row=es=>only(st.rows.flatMap((q,i)=>es.every(e=>edges.get(e.id).some(k=>q.lineIds.includes(k)))?[i]:[]))
		const masses=parts.filter(t=>t.kind==='masă'&&!r.symbols.some(q=>q.masses?.includes(t.id)))
		const seats=masses.filter(t=>t.class==='cap-posibil').map(t=>g.masses[t.id])
		const barriers=r.heads.filter(q=>q.staff===st.id).map(U).concat(r.barlines.filter(t=>t.staves.includes(st.id)).map(t=>t.U))
		const onRow=m=>m.through.length===1&&m.nodes.length===2&&!m.holes?row(m.through[0].map(i=>g.edges[i])):undefined
		const seen=m=>pixels(m).every(([x,y])=>im.v[y*im.width+x])
		function record(base,tip,shaft,flags,shared,anchor){
			const sign=Math.sign(V(base)-V(tip))
			const bound=p=>barriers.every(u=>(U(base)-u)*(U(p)-u)>0)
			const proof=[...shaft,...flags.flat(),...shared]
			if(!sign||anchor==null||new Set(proof).size!==proof.length||!supported(proof,g.nodes,im))return
			if(!proof.every(e=>bound(g.nodes[e.a])&&bound(g.nodes[e.b])))return
			const m=only(seats.filter(q=>bound(q)&&sign*(V(q)-V(base))>0&&sign*(onRow(q)-anchor)>0&&sign*(U(base)-U(q))>0&&
				!seats.some(t=>t!==q&&(U(base)-U(t))*(U(q)-U(t))<0)))
			if(!m||!seen(m))return
			const dot=only(masses.filter(t=>!t.class).map(t=>g.masses[t.id]).filter(q=>U(m)<U(q)&&bound(q)&&onRow(m)===onRow(q)&&
				q.through[0].some(i=>m.through[0].includes(i))&&seen(q)))
			const lines=edges.get(shaft[0].id).filter(k=>!st.rows.some(q=>q.lineIds.includes(k)))
			if(!lines.length)return
			out.push({kind:'note',staff:st.id,mass:m.id,base:base.id,tip:tip.id,edges:proof.map(e=>e.id),lines,
				shaft:shaft.map(e=>e.id),flags:flags.map(path=>path.map(e=>e.id)),prior:null,...(dot?{dot:dot.id}:{})})
		}
		for(const t of strokes){
			const tail=g.edges[t.edges.at(-1)]
			if(!tail)continue
			for(const base of [g.nodes[tail.a],g.nodes[tail.b]]){
				const j=other(base,tail)
				if(!leaf(base)||j.degree!==4||j.masses.length)continue
				const body=only(arms(j).filter(e=>e!==tail&&unused(e)))
				if(!body)continue
				const sides=arms(j).filter(e=>e!==body&&e!==tail),i=row(sides)
				if(i==null)continue
				const tip=other(j,body)
				if(tip.masses.length)continue
				if(tip.degree===2){
					const arc=only(arms(tip).filter(e=>e!==body&&unused(e)))
					if(!arc)continue
					const end=other(tip,arc),bridge=only(sides.filter(e=>other(j,e)===end))
					if(!bridge||end.degree!==3||!arms(end).some(e=>e!==bridge&&pair(end,e,bridge)))continue
					record(base,tip,[body,tail],[[arc]],[bridge],i)
				}
				if(tip.degree!==3)continue
				const top=arms(tip).filter(e=>e!==body)

				if(pair(tip,...top)&&Math.abs(row(top)-i)===1){
					for(const link of top){
						const fork=other(tip,link)
						if(fork.degree!==3||!arms(fork).some(e=>e!==link&&pair(fork,link,e)))continue
						const arc=only(arms(fork).filter(e=>e!==link&&unused(e)))
						if(!arc)continue
						const corner=other(fork,arc)
						const end=only(arms(corner).filter(e=>e!==arc&&unused(e)&&leaf(other(corner,e))))
						if(corner.degree!==2||!end)continue
						record(base,tip,[body,tail],[[arc,end]],[link],i)
					}
				}
				if(!pair(j,body,tail)||!pair(j,...sides))continue
				const stem=only(top.filter(e=>unused(e)&&pair(tip,e,body)))
				if(!stem)continue
				const inner=top.find(e=>e!==stem),cross=other(tip,inner),start=other(tip,stem)
				if(start.degree!==3||cross.degree!==4||!unused(inner))continue
				const end=only(arms(cross).filter(e=>e!==inner&&pair(cross,e,inner)&&leaf(other(cross,e))&&unused(e)))
				const bridge=only(sides.filter(e=>other(j,e)===cross))
				if(!end||!bridge)continue
				const upper=arms(start).filter(e=>e!==stem)
				if(!pair(start,...upper)||Math.abs(row(upper)-i)!==1)continue
				for(const link of upper){
					const notch=other(start,link)
					if(notch.degree!==3)continue
					const join=only(arms(notch).filter(e=>e!==link&&row([link,e])!=null&&!leaf(other(notch,e))))
					if(!join)continue
					const fork=other(notch,join)
					if(fork.degree!==3||!arms(fork).some(e=>e!==join&&pair(fork,e,join)))continue
					const arc=only(arms(fork).filter(e=>unused(e)&&e!==join))
					if(!arc)continue
					const corner=other(fork,arc)
					const last=only(arms(corner).filter(e=>e!==arc&&unused(e)))
					if(corner.degree!==2||!last)continue
					const exit=other(corner,last)
					if(exit.degree!==3||!arms(exit).some(e=>other(exit,e)===cross&&row([bridge,e])===i))continue
					record(base,start,[body,stem,tail],[[arc,last],[inner,end]],[link,join,bridge],i)
				}
			}
		}
	}
	return out.filter(p=>out.every(t=>p===t||p.mass!==t.mass&&!p.edges.some(i=>t.edges.includes(i))))
}
module.exports={candidates}
function apply(d,p){
	const source='pen-row-curl'
	require('./pen-row-turn').apply(d,p,source)
	if(p.dot!=null){
		const {heads,stems}=d.relations.signals.at(-1)
		d.relations.signals.push({source,heads,stems,kind:'punct-ambiguu',hypothesis:true,dots:1,
			items:[{kind:'masă',id:p.dot}],proof:p})
	}
}
module.exports.apply=apply
