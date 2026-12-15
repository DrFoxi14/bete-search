'use strict'
const {supported}=require('./anchor-cycle')
const {singlePath}=require('./chord-path')
const ends=e=>[e.a,e.b]
const sites=es=>[...new Set(es.flatMap(ends))].sort((a,b)=>a-b)
const faces=h=>new Set((h.alternatives||[]).flatMap(a=>a.faces||[]))
function conflicts({r,g,edges,free,isolated},im){
	const trace=s=>[...new Set(s.lineIds.flatMap(i=>edges.get(i)))]
	const out=[]
	for(const h of r.heads){
		const rings=faces(h)
		if(!rings.size)continue
		const ss=isolated.filter(s=>h.stems.includes(s.id))
		if(!ss.length||ss.length!==h.stems.length||!ss.every(s=>s.heads.includes(h.id)&&supported(trace(s),g.nodes,im)))continue
		const others=r.heads.filter(t=>t!==h&&t.stems.some(i=>h.stems.includes(i)))
		const outside=others.map(t=>r.stems.filter(s=>t.stems.includes(s.id)&&!ss.includes(s)))
		if(!outside.every(a=>a.length===1&&a[0].beams.length))continue
		const proofs=[]
		if(ss.length===2){
			const [a,b]=ss.map(trace)
			if(ss[0].lineIds.some(i=>ss[1].lineIds.includes(i)))continue
			for(const e of a.filter(t=>b.includes(t)&&t.a!==t.b)){
				const bridge=e.lineIds.filter(i=>free(i)&&edges.get(i).length===1)
				if(!bridge.length||![a,b].every(p=>p.some(t=>t!==e&&ends(t).some(v=>ends(e).includes(v)))))continue
				for(const f of g.faces)if(rings.has(f.id)&&f.boundary.edges.includes(e.id))
					proofs.push({kind:'shared-boundary',face:f.id,edge:e.id,bridge})
			}
		}
		if(ss.length===1&&others.length===1){
			const [s]=ss,es=trace(s)
			const nodes=p=>sites(es).filter(i=>p&&g.nodes[i].x===p[0]&&g.nodes[i].y===p[1])
			const starts=nodes(s.headPoint),tips=nodes(s.freePoint)
			if(starts.length!==1||tips.length!==1)continue
			const [start]=starts
			const path=singlePath(es.map(e=>({ends:ends(e),e})),start,tips[0])
			if(!path)continue
			const anchor=sites(trace(outside[0][0])).flatMap(i=>g.nodes[i].masses)
			const shared=g.nodes[start].masses.filter(m=>anchor.includes(m))
			if(!shared.length)continue
			for(const f of g.faces.filter(f=>rings.has(f.id))){
				if(f.boundary.masses.some(m=>shared.includes(m)))continue
				for(const e of es.filter(t=>ends(t).includes(start)&&!path.route.some(a=>a.e===t))){
					const other=ends(e).find(i=>i!==start)
					if(other===undefined||!g.nodes[other].masses.some(m=>f.boundary.masses.includes(m)))continue
					for(const line of e.lineIds.filter(free)){
						if(!path.route.every(a=>a.e.lineIds.includes(line)))continue
						if(!supported(edges.get(line),g.nodes,im))continue
						proofs.push({kind:'shared-route',face:f.id,edge:e.id,line,shared,route:path.route.map(a=>a.e.id)})
					}
				}
			}
		}
		if(proofs.length===1)out.push({head:h.id,stems:ss.map(s=>s.id),retained:others.map(t=>t.id),proof:proofs[0]})
	}
	return out.filter(c=>!out.some(t=>t!==c&&t.stems.some(i=>c.stems.includes(i))))
}
module.exports={conflicts}
