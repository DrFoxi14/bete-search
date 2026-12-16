'use strict'
const {evidence}=require('./beam-lanes')
const {singlePath}=require('./chord-path')
const ends=e=>[e.a,e.b]
const sorted=a=>[...new Set(a)].sort((a,b)=>a-b)
const arcs=es=>es.map(e=>({ends:ends(e),e}))

// Follow each shaft from its head to the first contact with a carrier.
// A route on the carrier must span every port and have ink of its own.
function paths(ctx,im,ids){
	const {g,r,rows,edges}=ctx,{valid,ink,byId}=evidence(ctx,im)
	const carrier=b=>b.edges?.length?b.edges.map(i=>byId.get(i)):[...new Set(b.lineIds.flatMap(ink))]
	const used=new Map(),beamEdges=new Set()
	function claim(e,owner){
		if(!used.has(e))used.set(e,new Set())
		used.get(e).add(owner)
	}
	for(const b of r.beams)for(const e of carrier(b)){
		claim(e,b)
		beamEdges.add(e)
	}
	for(const q of [...r.stems,...r.barlines,...r.symbols]){
		for(const e of (q.lineIds||[]).flatMap(ink))claim(e,q)
		for(const i of q.edges||[])claim(byId.get(i),q)
	}
	for(const u of r.unexplained)if(u.class||r.signals.some(t=>t.items?.some(i=>i.kind===u.kind&&i.id===u.id))){
		for(const i of u.edges||[])claim(byId.get(i),u)
	}
	const proofs=[]
	for(const id of sorted(ids)){
		const b=r.beams.find(q=>q.id===id)
		if(!b||b.stems.length<2)continue
		const es=carrier(b),vs=sorted(es.flatMap(ends))
		if(!es.length||!valid(es))continue
		const ports=[]
		for(const stem of sorted(b.stems)){
			const s=r.stems.find(q=>q.id===stem)
			if(!s?.headPoint||!s.beams.includes(id)||!r.links.beamStem.some(q=>q.stemId===stem&&q.beamId===id))break
			const shaft=[...new Set(s.lineIds.flatMap(i=>edges.get(i)))].filter(e=>!beamEdges.has(e))
			const nodes=sorted(shaft.flatMap(ends))
			const roots=nodes.filter(i=>g.nodes[i].x===s.headPoint[0]&&g.nodes[i].y===s.headPoint[1])
			if(roots.length!==1||vs.includes(roots[0]))break
			const options=[]
			for(const node of vs.filter(i=>nodes.includes(i))){
				const path=singlePath(arcs(shaft),roots[0],node)
				if(!path||path.vertices.slice(0,-1).some(i=>vs.includes(i)))continue
				const route=path.route.map(a=>a.e)
				if(valid(route))options.push({stem,node,shaft:route.map(e=>e.id)})
			}
			if(options.length!==1)break
			ports.push(options[0])
		}
		if(ports.length!==b.stems.length||sorted(ports.map(p=>p.node)).length!==ports.length)continue
		for(const a of ports)for(const z of ports){
			if(a.stem>=z.stem)continue
			const p=singlePath(arcs(es),a.node,z.node)
			if(!p||!ports.every(q=>p.vertices.includes(q.node)))continue
			const route=p.route.map(t=>t.e)
			if(!valid(route))continue
			const exclusive=route.filter(e=>used.get(e).size===1&&!e.lineIds.some(i=>rows.has(i)))
			if(!exclusive.length)continue
			proofs.push({beam:id,ports,route:route.map(e=>e.id),exclusive:exclusive.map(e=>e.id)})
		}
	}
	return proofs
}
module.exports={paths}
