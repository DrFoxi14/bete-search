'use strict'
const {singlePath}=require('./chord-path')
const {supported}=require('./anchor-cycle')
const ends=e=>[e.a,e.b]
const sites=es=>[...new Set(es.flatMap(ends))].sort((a,b)=>a-b)
const arcs=es=>es.map(e=>({ends:ends(e),e}))
function candidates({r,g,edges,free,rows,raw},im){
	const out=[],claimed=new Set(r.heads.map(h=>h.lineId))
	const available=i=>free(i)&&!claimed.has(i)
	const byEdge=new Map(g.edges.map(e=>[e.id,e]))
	for(const [line,es] of edges){
		if(!available(line)||!es.some(e=>e.lineIds.some(i=>rows.has(i))))continue
		const leaves=sites(es.filter(e=>e.lineIds.length===1)).filter(v=>g.nodes[v].degree===1&&!g.nodes[v].masses.length)
		if(leaves.length!==1)continue
		const [tip]=leaves,vs=new Set(sites(es))
		for(const f of g.faces){
			const boundary=f.boundary.edges.map(i=>byEdge.get(i))
			const rim=boundary.filter(e=>es.includes(e))
			if(!rim.length||!rim.some(e=>e.lineIds.length===1))continue
			for(const chord of boundary){
				if(es.includes(chord)||!ends(chord).every(v=>vs.has(v))||!chord.lineIds.every(available))continue
				const path=singlePath(arcs(rim),chord.a,chord.b)
				if(!path)continue
				const loop=path.route.map(a=>a.e)
				if(!loop.every(e=>e.lineIds.every(available))||!loop.some(e=>e.lineIds.length===1))continue
				if(!ends(chord).every(v=>loop.some(e=>ends(e).includes(v)&&e.lineIds.some(i=>chord.lineIds.includes(i)))))continue
				const witness=loop.flatMap(e=>e.lineIds.filter(i=>i!==line&&edges.get(i).length===1))
				if(witness.length!==1)continue
				const rest=arcs(es.filter(e=>!loop.includes(e)))
				const routes=path.vertices.map(v=>singlePath(rest,v,tip)).filter(Boolean)
				if(routes.length!==1)continue
				const route=routes[0],root=route.vertices[0]
				const staff=new Set(es.filter(e=>ends(e).some(v=>route.vertices.includes(v))).flatMap(e=>e.lineIds.filter(i=>rows.has(i)).map(i=>rows.get(i).split('/')[0])))
				if(staff.size!==1||!supported(es.concat(chord),g.nodes,im))continue
				const points=raw.get(witness[0]).points
				if(!points.length||!points.every(([x,y])=>im.v[Math.round(y)*im.width+Math.round(x)]))continue
				out.push({line,staff:Number([...staff][0]),face:f.id,root,tip,chord:chord.id,
					loop:loop.map(e=>e.id).sort((a,b)=>a-b),route:route.route.map(a=>a.e.id),witness:witness[0]})
			}
		}
	}
	return out.filter(c=>!out.some(t=>t!==c&&(t.line===c.line||t.face===c.face||t.witness===c.witness)))
}
// A closed contour with an arm can equally well belong to an accidental.
// Only reopen the disputed route when that exact route bounds the face
// and the continuation crosses a staff row away from the contour.
function rings(ctx,im){
	const {g,r,rows}=ctx
	const byId=new Map(g.edges.map(e=>[e.id,e]))
	const out=[]
	for(const c of candidates(ctx,im)){
		const chord=byId.get(c.chord)
		const owners=(r.ownershipConflicts||[]).filter(t=>t.proof.kind==='shared-route'&&
			t.proof.route.length===1&&t.proof.route[0]===c.chord&&
			ends(chord).some(i=>g.nodes[i].masses.some(m=>t.proof.shared.includes(m))))
		if(owners.length!==1)continue
		const vertices=sites(c.route.map(i=>byId.get(i))).filter(i=>i!==c.root&&i!==c.tip)
		const crossing=g.edges.filter(e=>ends(e).some(i=>vertices.includes(i))&&
			!c.route.includes(e.id)&&e.lineIds.some(i=>rows.get(i)?.startsWith(c.staff+'/')))
		if(!crossing.length||!supported(crossing,g.nodes,im))continue
		const [owner]=owners
		if(!owner.retained.every(i=>r.heads.some(h=>h.id===i&&h.staff===c.staff)))continue
		out.push({...c,crossing:crossing.map(e=>e.id).sort((a,b)=>a-b),conflict:r.ownershipConflicts.indexOf(owner)})
	}
	return out
}
module.exports={rings,candidates}
