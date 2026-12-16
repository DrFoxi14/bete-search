'use strict'
const {evidence,chain}=require('./beam-lanes')
const {cycle}=require('./accidental-cycle')
const ends=e=>[e.a,e.b]
const ids=a=>a.map(e=>e.id).sort((a,b)=>a-b)
function carriers(ctx,im,contact=false,outside=null,relay=null){
	const {g,r,rows,free}=ctx
	const {byId,incident,valid,ink,strokes}=evidence(ctx,im)
	const owned=new Set(r.symbols.flatMap(t=>t.edges||[]))
	const U=p=>p.x*r.frame.d[0]+p.y*r.frame.d[1]
	const V=p=>p.x*r.frame.n[0]+p.y*r.frame.n[1]
	const options=[]
	const faces=new Map()
	for(const f of g.faces){
		if(f.boundary.masses.length)continue
		for(const id of f.boundary.edges){
			if(!faces.has(id))faces.set(id,new Set())
			faces.get(id).add(f)
		}
	}
	for(const u of strokes){
		if(u.assignedStem!=null||u.staves.length!==(outside?0:1)||(u.stemContacts?.length||0)!==Number(contact)||u.touches.heads.length||u.touches.beams.length||u.touches.barlines.length)continue
		let [staff]=u.staves
		const es=u.edges.map(i=>byId.get(i))
		if(!chain(es)||!valid(es)||es.some(e=>owned.has(e.id)))continue
		const adjacent=new Set(es.flatMap(ends).flatMap(v=>incident[v]))
		for(const f of new Set([...adjacent].flatMap(e=>[...(faces.get(e.id)||[])]))){
			const c=cycle(f.boundary.edges.map(i=>byId.get(i)))
			if(!c||!valid(c.rim)||c.rim.some(e=>owned.has(e.id)))continue
			const shaft=es.filter(e=>!c.rim.includes(e)),split=shaft.length===es.length
			const common=split?c.rim.filter(e=>adjacent.has(e)&&u.lineIds.some(i=>free(i)&&ink(i).includes(e))):es.filter(e=>c.rim.includes(e))
			const a=chain(common),b=chain(shaft)
			if(!a||!b)continue
			const vertices=new Set(c.rim.flatMap(ends))
			const roots=b.filter(i=>vertices.has(i))
			if(roots.length!==1||!a.includes(roots[0]))continue
			const [root]=roots,tip=b[0]===root?b.at(-1):b[0]
			if(b.some(i=>g.nodes[i].masses.length))continue
			const lines=u.lineIds.filter(i=>free(i)&&shaft.every(e=>ink(i).includes(e))&&common.some(e=>ink(i).includes(e)))
			if(lines.length!==1)continue
			if(!f.runs.length||f.runs.some(([y,l,z])=>im.v.subarray(y*im.width+l,y*im.width+z+1).some(Boolean)))continue
			if(r.heads.some(h=>h.face===f.id||h.faces?.includes(f.id)||f.runs.some(([y,l,z])=>Math.round(h.y)===y&&l<=Math.round(h.x)&&Math.round(h.x)<=z)))continue
			const support=[],detached=[]
			let conflict=false
			const labels=e=>e.lineIds.filter(i=>rows.get(i)?.startsWith(staff+'/')).map(i=>rows.get(i))
			const other=(e,v)=>g.nodes[e.a===v?e.b:e.a]
			const external=[...new Set([...vertices].flatMap(v=>incident[v]))].filter(e=>!c.rim.includes(e)&&!shaft.includes(e))
			const sides=external.filter(e=>labels(e).length&&!ends(e).every(i=>vertices.has(i)))
			const levels=[...new Set(sides.flatMap(labels))]
			if(outside){
				const match=outside(ctx,incident,ink,U,V,f,vertices,external)
				if(!match)continue
				staff=match.staff
				detached.push(...match.between)
				sides.push(...external)
			}else if(!levels.length)continue
			for(const l of levels){
				const arms=sides.filter(e=>labels(e).includes(l))
				const reach=arms.map(e=>U(other(e,ends(e).find(i=>vertices.has(i))))-U(f))
				if(arms.length!==2||!reach.some(d=>d<0)||!reach.some(d=>d>0))conflict=true
			}
			const extra=external.filter(e=>!sides.includes(e))
			if(relay){
				const linked=relay(ctx,incident,ink,U,c,vertices,extra,b,root,shaft,levels,staff)
				if(!linked)continue
				support.push(...linked)
			}else if(extra.some(e=>!ends(e).every(i=>vertices.has(i))&&!ends(e).some(i=>(incident[i].length===1&&ends(e).includes(root))||sides.some(t=>!vertices.has(i)&&ends(t).includes(i)))))continue
			if((V(f)-V(g.nodes[root]))*(V(g.nodes[tip])-V(g.nodes[root]))>=0)continue
			// The two ordinary stem readings place the upward exit after
			// the hollow and the downward exit before it in staff order.
			if((V(f)-V(g.nodes[root]))*(U(f)-U(g.nodes[root]))>=0)continue
			support.push(...external)
			let crossing=false
			if(!relay)for(const v of b.filter(i=>i!==root)){
				let sides=incident[v].filter(e=>!shaft.includes(e))
				if(!sides.length)continue
				if(v===tip){
					const leaves=sides.filter(e=>incident[e.a===v?e.b:e.a].length===1)
					if(leaves.length===1&&sides.length>1){
						support.push(...leaves)
						sides=sides.filter(e=>!leaves.includes(e))
					}
				}
				if(v===tip&&sides.length===3){
					// A row can branch and rejoin at the same neighbour.
					const neighbours=new Set(sides.map(e=>e.a===v?e.b:e.a))
					if(neighbours.size===2&&labels(sides[0]).some(l=>sides.every(e=>labels(e).includes(l)))){
						support.push(...sides)
						continue
					}
				}
				if(v===tip&&sides.every(e=>incident[e.a===v?e.b:e.a].length===1)){support.push(...sides);continue}
				if(sides.length!==2||!labels(sides[0]).some(l=>labels(sides[1]).includes(l))){conflict=true;break}
				if(v!==tip)crossing=true
				support.push(...sides)
			}
			if(incident[tip].length!==1&&!crossing)continue
			if(detached.some(e=>owned.has(e.id)||!valid([e])))continue
			if(conflict||support.some(e=>owned.has(e.id))||!valid([...shaft,...support,...c.rim]))continue
			options.push({staff,stem:null,proof:{split,stroke:u.id,faces:[f.id],line:lines[0],root,tip,rim:ids(c.rim),shaft:ids(shaft),support:ids([...support,...detached])}})
		}
	}
	return options.filter(c=>!options.some(t=>t!==c&&(t.proof.stroke===c.proof.stroke||t.proof.rim.some(i=>c.proof.rim.includes(i))))).sort((a,b)=>a.proof.stroke-b.proof.stroke)
}
module.exports={carriers}
