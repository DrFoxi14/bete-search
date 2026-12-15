'use strict'
const {continuous}=require('./beam-sets')
const {singlePath}=require('./chord-path')
const {supported}=require('./anchor-cycle')
const ends=e=>[e.a,e.b]
const sites=es=>[...new Set(es.flatMap(ends))]
const at=(n,p)=>p&&n.x===p[0]&&n.y===p[1]
const path=(es,a,b)=>singlePath(es.map(e=>({ends:ends(e),e})),a,b)
const other=(e,v)=>e.a===v?e.b:e.a

// A row and a separate primitive share an arc and then diverge.
// The second row trace rejoins the primitive at its other endpoint.
function loops({r,g,edges,free,rows,isolated},im){
	const out=[]
	for(const open of r.signals.filter(a=>a.kind==='punte-deschisă')){
		const peers=open.stems.map(i=>isolated.find(s=>s.id===i))
		if(peers.length<2||peers.some(s=>!s?.freePoint||!s.heads.length))continue
		const seed=peers[0].lineIds.flatMap(i=>edges.get(i))
		const rowsAtTip=new Set(seed.filter(e=>ends(e).some(v=>at(g.nodes[v],peers[0].freePoint))).flatMap(e=>e.lineIds.filter(i=>rows.has(i))))
		for(const line of rowsAtTip){
			if(r.beams.some(b=>b.lineIds.includes(line)))continue
			const es=edges.get(line)
			if(!peers.every(s=>es.some(e=>ends(e).some(v=>at(g.nodes[v],s.freePoint))&&e.lineIds.some(i=>s.lineIds.includes(i)))))continue
			if(r.stems.some(s=>!peers.includes(s)&&sites(es).some(v=>at(g.nodes[v],s.freePoint))))continue
			const [staff,row]=rows.get(line).split('/').map(Number)
			const same=i=>rows.get(i)===rows.get(line)&&i!==line
			for(const extension of new Set(es.flatMap(e=>e.lineIds.filter(free)))){
				const ext=edges.get(extension)
				const shared=ext.filter(e=>es.includes(e))
				if(shared.length!==1)continue
				const [joint]=shared
				for(const v of ends(joint)){
					const end=other(joint,v)
					if(ext.some(e=>e!==joint&&ends(e).includes(v)))continue
					const branches=ext.filter(e=>e!==joint&&ends(e).includes(end))
					if(branches.length!==1)continue
					const [arm]=branches,w=other(arm,end)
					const route=g.edges.filter(e=>e.lineIds.some(same))
					const arc=path(route,v,w)
					if(!arc||arc.vertices.includes(end))continue
					if(!supported([...es,...ext,...arc.route.map(a=>a.e)],g.nodes,im))continue
					out.push({peers:open.stems,staff,row,carrier:line,extension,v,end,w,
						arc:arc.route.map(a=>a.e.id),vertices:arc.vertices,arm:arm.id})
				}
			}
		}
	}
	return out
}
module.exports={loops}

// Only order in the staff frame is used. Bound the open cell by the
// two graph neighbours on the row and the next row towards the fork.
function cell({r,g},staff,crossing,towards,atRow,limits){
	const U=p=>p.x*r.frame.d[0]+p.y*r.frame.d[1]
	const V=p=>p.x*r.frame.n[0]+p.y*r.frame.n[1]
	const rows=r.staves.find(s=>s.id===staff).rows
	const delta=(p,i)=>V(p)-rows[i].a-rows[i].b*U(p)
	const direction=Math.sign(delta(g.nodes[towards],atRow))
	if(!direction||!rows[atRow+direction])return []
	const [a,b]=limits.map(i=>U(g.nodes[i])).sort((x,y)=>x-y)
	if(!(a<U(g.nodes[crossing])&&U(g.nodes[crossing])<b))return []
	return g.masses.filter(m=>a<U(m)&&U(m)<b&&direction*delta(m,atRow)>0&&direction*delta(m,atRow+direction)<0)
}
function groups(ctx,im){
	const {g,r,edges,free,rows}=ctx,out=[]
	const incident=g.nodes.map(()=>[])
	for(const e of g.edges)for(const v of ends(e))incident[v].push(e)
	for(const c of loops(ctx,im)){
		const arm=g.edges.find(e=>e.id===c.arm)
		const onRow=i=>rows.get(i)?.startsWith(c.staff+'/')
		for(const outer of arm.lineIds.filter(i=>i!==c.extension&&free(i))){
			const outside=edges.get(outer)
			const ports=outside.filter(e=>ends(e).includes(c.w)&&e!==arm&&e.lineIds.every(i=>i===outer||onRow(i)))
			if(ports.length!==1)continue
			const port=ports[0],root=other(port,c.w)
			const lanes=outside.filter(e=>ends(e).includes(root)&&e!==port).flatMap(e=>e.lineIds.filter(onRow))
			for(const lane of new Set(lanes)){
				const cross=Number(rows.get(lane).split('/')[1])
				if(cross===c.row)continue
				const sides=edges.get(lane).filter(e=>ends(e).includes(root))
				if(sides.length!==2)continue
				const bounds=sides.map(e=>other(e,root))
				for(const v of c.vertices.slice(1,-1)){
					const inner=incident[v].filter(e=>!c.arc.includes(e.id))
					if(inner.length!==1)continue
					const first=inner[0],entry=other(first,v)
					if(!bounds.includes(entry))continue
					for(const line of first.lineIds.filter(free)){
						const shaft=edges.get(line)
						if(!shaft.some(e=>c.arc.includes(e.id))||!shaft.some(e=>sides.includes(e)))continue
						const leaves=sites(shaft).filter(i=>incident[i].length===1)
						if(leaves.length!==2)continue
						const tips=leaves.map(i=>incident[i][0])
						const fork=other(tips[0],leaves[0])
						if(other(tips[1],leaves[1])!==fork)continue
						const witness=tips[0].lineIds.filter(i=>i!==line&&free(i)&&edges.get(i).length===tips.length&&tips.every(e=>edges.get(i).includes(e)))
						if(witness.length!==1)continue
						const walk=path(shaft,v,fork)
						if(!walk||walk.route[0].e!==first)continue
						const route=walk.route.map(a=>a.e)
						if(!supported([...route,...tips,...sides,port,arm],g.nodes,im))continue
						const candidates=cell(ctx,c.staff,root,fork,cross,bounds)
						if(candidates.length!==1)continue
						const [m]=candidates
						if(m.nodes.length||!r.unexplained.some(u=>u.kind==='masă'&&u.id===m.id))continue
						if(r.heads.some(h=>h.x===m.x&&h.y===m.y))continue
						const pixels=m.runs.flatMap(([y,a,b])=>Array.from({length:b-a+1},(_,i)=>[a+i,y]))
						if(!continuous([{a:0,b:0,points:pixels}],[{pixels:[]}],im))continue
						out.push({...c,outer,root,line,fork,vInner:v,entry,witness:witness[0],mass:m.id,lane,
							bounds:bounds.sort((a,b)=>a-b),route:route.map(e=>e.id),port:port.id,
							sides:sides.map(e=>e.id).sort((a,b)=>a-b),tips:tips.map(e=>e.id).sort((a,b)=>a-b)})
					}
				}
			}
		}
	}
	const sources=c=>[c.carrier,c.extension,c.line,c.outer,c.witness]
	return out.filter(c=>!out.some(t=>t!==c&&(t.mass===c.mass||t.peers.some(i=>c.peers.includes(i))||
		sources(t).some(i=>sources(c).includes(i)))))
}
module.exports.groups=groups

// Both free arms must be outside the staff after visiting its rows
// in order. This does not resolve staff assignment or ledger number.
function ledger({r,g,edges,rows},c){
	const staff=r.staves.find(s=>s.id===c.staff)
	const crossing=[]
	let v=c.vInner
	for(const id of c.route){
		const atVertex=new Set(g.edges.filter(e=>ends(e).includes(v)&&!c.route.includes(e.id)).flatMap(e=>e.lineIds.map(i=>rows.get(i)))
			.filter(k=>k?.startsWith(c.staff+'/')))
		if(atVertex.size!==1)return
		const row=Number([...atVertex][0].split('/')[1])
		if(crossing.at(-1)!==row)crossing.push(row)
		v=other(g.edges.find(e=>e.id===id),v)
	}
	if(v!==c.fork||crossing.length!==staff.rows.length)return
	const last=staff.rows.length-1
	if(!crossing.every((n,i)=>n===(c.row===0?i:last-i)))return
	const l=staff.rows[crossing.at(-1)]
	const outside=i=>{
		const p=g.nodes[i],u=p.x*r.frame.d[0]+p.y*r.frame.d[1],v=p.x*r.frame.n[0]+p.y*r.frame.n[1]
		return c.row===0?v>l.a+l.b*u:v<l.a+l.b*u
	}
	if(!sites(edges.get(c.witness)).every(outside))return
	const strokes=r.unexplained.filter(u=>u.kind==='trăsătură'&&!u.class&&u.edges?.length===c.tips.length&&c.tips.every(i=>u.edges.includes(i)))
	if(strokes.length===1)return strokes[0]
}
module.exports.ledger=ledger
