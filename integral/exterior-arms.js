'use strict'
const {continuous}=require('./beam-sets')
const {enclosed}=require('./fill-ink')
const {evidence}=require('./beam-lanes')
const {singlePath}=require('./chord-path')
const ends=e=>[e.a,e.b]
const other=(e,v)=>e.a===v?e.b:e.a
const sorted=a=>[...new Set(a)].sort((a,b)=>a-b)
function branches(ctx,im){
	const {g,r,edges,free,rows}=ctx
	const {valid,ink,incident,byId}=evidence(ctx,im)
	const U=p=>p.x*r.frame.d[0]+p.y*r.frame.d[1]
	const labels=e=>[...new Set(e.lineIds.filter(i=>rows.has(i)&&ink(i).includes(e)).map(i=>rows.get(i)))]
	const out=[]
	const owned=new Set(r.symbols.flatMap(t=>t.edges||[]))
	const signals=r.signals.filter(t=>t.kind==='grindă-ambiguă'&&t.proof?.shafts)
	const leafAt=(e,v)=>incident[other(e,v)].length===1&&!g.nodes[other(e,v)].masses.length
	for(const s of r.stems){
		if(!s.headPoint||!s.freePoint||!s.heads.length||!s.beams.length)continue
		const source=signals.filter(t=>t.stems.includes(s.id))
		if(source.length!==1)continue
		const proof=source[0].proof
		const carrier=r.beams.find(b=>b.id===source[0].beams[0])
		if(!carrier||!s.beams.includes(carrier.id)||!carrier.stems.includes(s.id))continue
		const shaftProof=proof.shafts.find(t=>t.stem===s.id)
		if(!shaftProof||!proof.route.every(i=>carrier.edges?.includes(i)))continue
		const intact=ids=>ids.length&&ids.every(i=>byId.has(i))&&valid(ids.map(i=>byId.get(i)))
		if(!intact(proof.route)||proof.shafts.some(t=>!intact(t.edges)))continue
		const staff=r.staves.find(t=>t.id===s.staff)
		const opposite=s.staff+'/'+(staff.rows.length-1-proof.side)
		const shaft=[...new Set(s.lineIds.flatMap(i=>edges.get(i)))]
		const vertices=sorted(shaft.flatMap(ends))
		const at=pt=>vertices.filter(i=>g.nodes[i].x===pt[0]&&g.nodes[i].y===pt[1])
		const a=at(s.freePoint),b=at(s.headPoint)
		if(a.length!==1||b.length!==1||a[0]!==proof.tips[proof.shafts.indexOf(shaftProof)])continue
		// Contract a shared mass only when a current head lies on its ink.
		const arcs=shaft.map(e=>({ends:ends(e),e}))
		for(const id of sorted(vertices.flatMap(i=>g.nodes[i].masses))){
			const m=g.masses[id],ports=m.nodes.filter(i=>vertices.includes(i))
			if(ports.length!==2||!r.heads.some(h=>s.heads.includes(h.id)&&m.runs.some(([y,l,z])=>
				Math.round(h.y)===y&&l<=Math.round(h.x)&&Math.round(h.x)<=z)))continue
			const points=m.runs.flatMap(([y,l,z])=>Array.from({length:z-l+1},(_,k)=>[l+k,y]))
			if(continuous([{a:ports[0],b:ports[1],points}],g.nodes,im))arcs.push({ends:ports,mass:id})
		}
		const path=singlePath(arcs,a[0],b[0])
		if(!path||!path.route.filter(q=>q.e).every(q=>valid([q.e])))continue
		const along=new Set(path.route.map(q=>q.e).filter(Boolean))
		const evidenceFor=(root,form,body,support,extra={})=>{
			if(body.some(e=>owned.has(e.id))||!valid([...body,...support]))return
			out.push({stem:s.id,root,form,body:sorted(body.map(e=>e.id)),support:sorted(support.map(e=>e.id)),
				path:path.route.map(q=>q.e?{edge:q.e.id}:{mass:q.mass}),...extra})
		}
		for(const v of path.vertices.slice(1,-1)){
			if(g.nodes[v].masses.length)continue
			const arms=incident[v].filter(e=>!along.has(e))
			const leaves=incident[v].filter(e=>leafAt(e,v))
			const pairs=[]
			for(const line of sorted(leaves.flatMap(e=>e.lineIds.filter(free)))){
				const pair=leaves.filter(e=>ink(line).includes(e))
				if(pair.length===2&&ink(line).length===2)pairs.push(pair)
			}
			const sides=arms.filter(e=>labels(e).length)
			if(pairs.length===1&&sides.length===2&&labels(sides[0]).some(i=>labels(sides[1]).includes(i)))
				evidenceFor(v,'fork',pairs[0],sides)
			// A terminal fan can carry the shaft tip and a second independent
			// fork. Keep the shaft itself as supporting ink only.
			if(pairs.length===1&&pairs[0].every(e=>!along.has(e))&&arms.every(e=>leaves.includes(e))&&
				leaves.some(e=>along.has(e))&&path.route.some(q=>q.mass!=null)&&
				arms.filter(e=>!pairs[0].includes(e)).every(e=>e.lineIds.some(i=>free(i)&&ink(i).includes(e))))
				evidenceFor(v,'terminal',pairs[0],incident[v].filter(e=>!pairs[0].includes(e)))
			if(arms.length===1){
				const [branch]=arms,w=other(branch,v)
				for(const arm of incident[v].filter(e=>along.has(e))){
					const z=other(arm,v)
					const back=incident[w].filter(e=>ends(e).includes(z)&&labels(e).length)
					if(back.length!==1||incident[w].length!==3)continue
					const [row]=back,level=labels(row)[0]
					const extension=incident[w].find(e=>e!==branch&&e!==row&&labels(e).includes(level))
					if(!extension||!incident[z].some(e=>e!==row&&labels(e).includes(level)))continue
					const next=incident[v].find(e=>e!==arm&&along.has(e))
					if(!next||!branch.lineIds.some(i=>free(i)&&ink(i).includes(branch)&&ink(i).includes(next)))continue
					const triangle=[branch,arm,row]
					const faces=g.faces.filter(f=>f.boundary.edges.length===triangle.length&&triangle.every(e=>f.boundary.edges.includes(e.id)))
					if(faces.length===1&&enclosed(faces[0],im))evidenceFor(v,'cycle',[branch,next],[arm,row,extension],{face:faces[0].id})
				}
			}
			if(arms.length!==2)continue
			for(const bridge of arms){
				const w=other(bridge,v)
				if(incident[w].length!==3||g.nodes[w].masses.length||path.vertices.includes(w))continue
				const [side]=arms.filter(e=>e!==bridge),levels=labels(side)
				if(levels.length!==1||levels[0]!==opposite)continue
				const [level]=levels
				const backs=incident[w].filter(e=>e!==bridge&&labels(e).includes(level))
				if(backs.length!==1)continue
				const [back]=backs,[leaf]=incident[w].filter(e=>e!==bridge&&e!==back)
				const tip=other(leaf,w)
				if(incident[tip].length!==1||g.nodes[tip].masses.length||labels(leaf).length)continue
				const order=[other(side,v),v,w,other(back,w)].map(i=>U(g.nodes[i]))
				if(!order.slice(1).every((u,k)=>u>order[k])&&!order.slice(1).every((u,k)=>u<order[k]))continue
				const lines=leaf.lineIds.filter(i=>free(i)&&ink(i).includes(leaf)&&ink(i).includes(bridge))
				if(lines.length!==1||!valid([bridge,leaf,side,back]))continue
				evidenceFor(v,'row',[bridge,leaf],[side,back],{level,far:w})
			}
		}
	}
	return out.filter(t=>!out.some(q=>q!==t&&(q.root===t.root||q.body.some(i=>t.body.includes(i))))).sort((a,b)=>a.root-b.root)
}
module.exports={branches}
