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
	const free=r.unexplained.filter(t=>!used.has(t.kind+t.id)&&t.assignedStem==null&&
		!['heads','stems','beams','barlines'].some(k=>t.touches?.[k]?.length))
	const strokes=free.filter(t=>t.kind==='trăsătură'&&!r.symbols.some(q=>q.edges?.some(i=>t.edges.includes(i))))
	for(const st of r.staves){
		const row=es=>only(st.rows.flatMap((q,i)=>es.every(e=>edges.get(e.id).some(k=>q.lineIds.includes(k)))?[i]:[]))
		const barriers=[...r.barlines.filter(t=>t.staves.includes(st.id)).map(t=>t.U),...r.heads.filter(h=>h.staff===st.id).map(U)]
		const masses=free.filter(t=>t.kind==='masă'&&t.class==='cap-posibil'&&t.staves.includes(st.id)&&
			!r.symbols.some(q=>q.masses?.includes(t.id))).map(t=>g.masses[t.id])
		const parts=strokes.filter(t=>t.staves.includes(st.id))
		// A stem and a returning branch bound a face on the next row.
		// A separate arc crosses the first row and ends on the same side.
		const freeEdges=new Set(parts.flatMap(t=>t.edges))
		function walk(start,edge){
			const path=[edge]
			let n=other(start,edge)
			while(n.degree===2&&!n.masses.length){
				const next=only(arms(n).filter(e=>!path.includes(e)))
				if(!next)return {}
				path.push(next)
				n=other(n,next)
			}
			return {path,n}
		}
		for(const j of g.nodes.filter(n=>n.degree===4&&!n.masses.length)){
			for(const shaft of arms(j).filter(e=>freeEdges.has(e.id))){
				const b=other(j,shaft)
				if(b.degree!==4||b.masses.length)continue
				const tail=only(arms(b).filter(e=>e!==shaft&&freeEdges.has(e.id)&&leaf(other(b,e))))
				if(!tail)continue
				const lower=arms(b).filter(e=>e!==tail&&e!==shaft),i=row(lower)
				if(i==null||i===0)continue
				for(const start of arms(j).filter(e=>e!==shaft&&freeEdges.has(e.id))){
					const {n,path}=walk(j,start)
					if(!n||n.degree!==3||n.masses.length||!path.every(e=>freeEdges.has(e.id)))continue
					const bridge=only(lower.filter(e=>other(b,e)===n))
					if(!bridge||row(arms(n).filter(e=>e!==path.at(-1)))!==i||!pair(n,...arms(n).filter(e=>e!==path.at(-1))))continue
					const loop=[shaft,bridge,...path]
					if(!g.faces.some(f=>f.boundary.edges.length===loop.length&&loop.every(e=>f.boundary.edges.includes(e.id))))continue
					const upper=arms(j).filter(e=>e!==shaft&&e!==start)
					if(row(upper)!==i-1)continue
					const towards=only(upper.filter(e=>(U(other(j,e))-U(j))*(U(n)-U(j))>0))
					if(!towards)continue
					const {n:k,path:shared}=walk(j,towards)
					if(!k||k.degree!==4||k.masses.length||row(shared)!==i-1)continue
					const across=only(arms(k).filter(e=>e!==shared.at(-1)&&pair(k,e,shared.at(-1))))
					if(!across||row([across])!==i-1)continue
					const outer=arms(k).filter(e=>e!==across&&e!==shared.at(-1))
					if(!pair(k,...outer))continue
					const arcs=outer.map(e=>walk(k,e))
					if(!arcs.every(q=>q.n&&leaf(q.n)))continue
					const side=p=>Math.sign(p.x*r.frame.n[0]+p.y*r.frame.n[1]-st.rows[i-1].a-st.rows[i-1].b*U(p))
					if(side(arcs[0].n)*side(arcs[1].n)>=0)continue
					const outerPath=arcs.flatMap(q=>q.path),base=other(b,tail)
					const es=[shaft,tail,...outerPath,...path],ids=es.map(e=>e.id)
					const owners=parts.filter(t=>t.edges.some(id=>ids.includes(id)))
					if(!ids.every(id=>freeEdges.has(id))||owners.some(t=>t.edges.some(id=>!ids.includes(id))))continue
					const proof=[...es,bridge,...shared]
					if(!supported(proof,g.nodes,im))continue
					const within=p=>!barriers.some(u=>(U(base)-u)*(U(p)-u)<=0)
					if(![j,k,n,...arcs.map(q=>q.n)].every(within))continue
					const m=only(masses.filter(m=>within(m)&&!m.holes&&m.through.length===1&&m.nodes.length===2&&
						row(m.through[0].map(id=>g.edges[id]))===i+1))
					if(!m||!pixels(m).every(([x,y])=>im.v[y*im.width+x]))continue
					out.push({kind:'note',staff:st.id,mass:m.id,base:base.id,tip:j.id,edges:proof.map(e=>e.id),
						lines:edges.get(shaft.id).filter(k=>!st.rows.some(q=>q.lineIds.includes(k))),shaft:[shaft.id,tail.id],
						flags:[outerPath,path].map(es=>es.map(e=>e.id)),prior:null,strokes:owners.map(t=>t.id)})
				}
			}
		}
		for(const t of parts.filter(t=>t.edges.length===3&&t.class==='candidat-tijă')){
			const shaft=t.edges.map(i=>g.edges[i])
			const middle=only(shaft.filter(e=>[e.a,e.b].every(j=>arms(g.nodes[j]).filter(q=>shaft.includes(q)).length===2)))
			if(!middle||!supported(shaft,g.nodes,im))continue
			for(const j of [middle.a,middle.b]){
				const a=g.nodes[j],b=other(a,middle)
				const first=only(arms(a).filter(e=>e!==middle&&shaft.includes(e)))
				const last=only(arms(b).filter(e=>e!==middle&&shaft.includes(e)))
				if(!first||!last||a.masses.length||b.masses.length||!pair(a,first,middle)||!pair(b,middle,last))continue
				const tip=other(a,first),base=other(b,last)
				const cross=n=>{
					const sides=arms(n).filter(e=>!shaft.includes(e))
					if(sides.length===2&&pair(n,...sides))return row(sides)
				}
				const i=cross(b)
				if(!leaf(base)||i==null)continue
				if(leaf(tip)){
					const step=i-cross(a)
					if(Math.abs(step)!==1)continue
					const within=p=>!barriers.some(u=>(U(base)-u)*(U(p)-u)<=0)
					if(![tip,a,b].every(within))continue
					const m=only(masses.filter(m=>{
						if(!within(m)||m.holes||m.nodes.length!==4||m.through.length!==2)return false
						const rows=m.through.map(p=>row(p.map(k=>g.edges[k])))
						return rows.includes(i+step)&&rows.includes(i+2*step)
					}))
					if(!m||!pixels(m).every(([x,y])=>im.v[y*im.width+x]))continue
					out.push({kind:'note',staff:st.id,mass:m.id,base:base.id,tip:tip.id,edges:t.edges,shaft:t.edges,flags:[],prior:null,strokes:[t.id]})
				}else if(tip.degree===2&&!tip.masses.length&&a.degree===3){
					const back=only(arms(tip).filter(e=>e!==first)),link=only(arms(a).filter(e=>!shaft.includes(e)))
					if(!back||!link)continue
					const fork=other(a,link)
					if(fork.degree!==4||fork.masses.length)continue
					const ends=arms(fork).filter(e=>e!==link&&leaf(other(fork,e)))
					const side=only(arms(fork).filter(e=>e!==link&&!ends.includes(e)))
					if(ends.length!==2||!side||row([side,back])!==i-1)continue
					if((U(other(fork,side))-U(fork))*(U(other(tip,back))-U(tip))>=0)continue
					const extra=[link,...ends],owners=extra.map(e=>only(parts.filter(q=>only(q.edges)===e.id)))
					if(!owners.every(Boolean)||!supported(extra,g.nodes,im))continue
					out.push({kind:'rest',staff:st.id,edges:[...t.edges,...extra.map(e=>e.id)],strokes:[t.id,...owners.map(q=>q.id)]})
				}
			}
		}
	}
	return out.filter(p=>out.every(t=>p===t||(!p.edges.some(i=>t.edges.includes(i))&&(p.mass==null||p.mass!==t.mass))))
}
function apply(d,p){
	if(p.kind==='rest')require('./pen-group-review').apply(d,p,'pen-row-span')
	else require('./pen-row-turn').apply(d,p,'pen-row-span')
}
module.exports={candidates,apply}
