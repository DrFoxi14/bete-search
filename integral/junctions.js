'use strict'
const {geometry}=require('./crossings')
const other=(e,i)=>e.a===i?e.b:e.a

// Follow the supporting primitive from a free end. Refuse equal alternative
// paths instead of letting the input edge order select one at a junction.
function paths(adj,id,end){
	const prev=new Map([[end,null]]),depth=new Map([[end,0]]),ambiguous=new Set()
	for(const [i] of prev)for(const e of adj[i]){
		if(!e.lineIds.includes(id))continue
		const j=other(e,i),d=depth.get(i)+1
		if(!prev.has(j)){
			prev.set(j,e)
			depth.set(j,d)
		}else if(depth.get(j)===d)ambiguous.add(j)
	}
	const result=[]
	for(const [i,edge] of prev){
		if(!edge)continue
		const path=[],chain=[]
		for(let v=i;prev.get(v);v=other(prev.get(v),v)){
			path.push(v)
			chain.push(prev.get(v))
		}
		if(!path.some(v=>ambiguous.has(v)))result.push({path,chain})
	}
	return result
}

function sharedRows([a,b],rows){
	const right=new Set(b.lineIds.map(id=>rows.get(id)))
	return a.lineIds.filter(id=>rows.has(id)&&right.has(rows.get(id))).map(id=>rows.get(id))
}

function continuations(adj,start,support){
	const seen=new Set(),queue=adj[start].filter(e=>e.lineIds.includes(support))
	for(const e of queue){
		if(seen.has(e.id))continue
		seen.add(e.id)
		for(const v of [e.a,e.b])if(adj[v].length===2){
			for(const t of adj[v])if(t.lineIds.includes(support)&&!seen.has(t.id))queue.push(t)
		}
	}
	return seen
}

function junctions({relations:r,res},im){
	const g=res.graph
	const rows=new Map(r.staves.flatMap(t=>t.rows.flatMap((row,i)=>row.lineIds.map(id=>[id,t.id+'/'+i]))))
	const used=new Set([...r.stems,...r.barlines,...r.beams].flatMap(t=>t.lineIds))
	const free=id=>!rows.has(id)&&!used.has(id)
	const adj=g.nodes.map(()=>[]),index=new Map()
	for(const e of g.edges){
		for(const i of [e.a,e.b])adj[i].push(e)
		for(const id of e.lineIds){
			if(!index.has(id))index.set(id,new Set())
			index.get(id).add(e.a).add(e.b)
		}
	}
	const {shape,meets}=geometry(im)
	const staff=res.lines.filter(l=>rows.has(l.id)).map(l=>[rows.get(l.id),shape(l.points)])
	const out=[]
	// A terminal junction with two disjoint continuations and a residual arm.
	// One continuation reaches an outside row, the other has two free ends.
	for(const node of g.nodes){
		const i=node.id,es=adj[i]
		if(es.length!==5||node.through.length!==2)continue
		const leaves=es.filter(e=>g.nodes[other(e,i)].degree===1)
		if(leaves.length!==4)continue
		const shaft=es.find(e=>!leaves.includes(e))
		const pairs=node.through.map(ids=>ids.map(id=>g.edges[id]))
		if(new Set(pairs.flat()).size!==4||!pairs.flat().every(e=>es.includes(e)))continue
		const stem=pairs.find(a=>a.includes(shaft))
		if(!stem)continue
		const lateral=pairs.find(a=>a!==stem)
		const arm=leaves.find(e=>!pairs.flat().includes(e))
		if(!arm||leaves.some(e=>e.lineIds.some(id=>!free(id))))continue
		const shared=pair=>pair[0].lineIds.filter(id=>free(id)&&pair[1].lineIds.includes(id))
		const lines=shared(stem),cross=shared(lateral)
		if(lines.length!==1||cross.length!==1||cross[0]===lines[0])continue
		const links=lateral.flatMap(e=>shared([arm,e]))
		if(links.length!==1||links.includes(lines[0])||links.includes(cross[0]))continue
		const line=lines[0],tip=other(shaft,i)
		if(res.lines.find(l=>l.id===line)?.gaps!==0)continue
		const continuations=adj[tip].filter(e=>e!==shaft)
		if(continuations.length!==2)continue
		const cuts=[...new Set(sharedRows(continuations,rows))]
		if(cuts.length!==1)continue
		const [owner,row]=cuts[0].split('/').map(Number)
		if(row!==0&&row!==r.staves.find(t=>t.id===owner).rows.length-1)continue
		const xy=[node.x,node.y].map(Math.round)
		if(!im.v[xy[1]*im.width+xy[0]])continue
		out.push({line,staff:owner,cuts,xy,source:'ledger',contact:'graph',region:i,
			support:links[0],route:stem.map(e=>e.id),arms:[...lateral,arm].map(e=>e.id)})
	}
	const byId=new Map(res.lines.map(l=>[l.id,l])),switches=[]
	for(const l of res.lines){
		if(!free(l.id)||l.gaps)continue
		const ends=[...(index.get(l.id)||[])].filter(i=>g.nodes[i].degree===1)
		if(!ends.length)continue
		const line=shape(l.points)
		const hit=new Set(staff.filter(([k,b])=>meets(line,b)).map(t=>t[0]))
		if(hit.size<2)continue
		for(const end of ends)for(const {path,chain} of paths(adj,l.id,end)){
			const sides=path.map(v=>adj[v].filter(e=>!chain.includes(e)))
			const terminal=path[0]
			const anchors=new Set(sides[0].flatMap(e=>e.lineIds.filter(k=>rows.has(k)).map(k=>rows.get(k))))
			const [anchor]=anchors
			const contacts=sides.slice(1).map(es=>new Set(es.flatMap(e=>e.lineIds.map(k=>rows.get(k)).filter(k=>hit.has(k)))))
			const crossed=ordered(contacts)
			if(anchors.size===1&&!hit.has(anchor)&&crossed.length===hit.size&&consecutive(anchor,crossed)){
				for(const support of chain[0].lineIds){
					if(support===l.id||!free(support))continue
					const h=byId.get(support)
					if(!h||h.gaps||!joined(l,h,im))continue
					const xy=h.points[h.points.length>>1].map(Math.round)
					if(!im.v[xy[1]*im.width+xy[0]])continue
					const arms=adj[terminal].filter(e=>e.lineIds.includes(support))
					const leaves=[...index.get(support)].filter(i=>g.nodes[i].degree===1)
					const source=adj[terminal].length===3&&arms.length===3&&leaves.length===1?'continuation':'paired'
					switches.push({line:l.id,staff:Number(anchor.split('/')[0]),anchor,cuts:crossed,xy,
						source,contact:'graph',region:terminal,support,route:chain.slice().reverse().map(e=>e.id),
						arms:[...continuations(adj,terminal,support)].filter(id=>id!==chain[0].id)})
				}
			}
			if(sides.slice(1).some(es=>es.some(e=>!e.lineIds.some(id=>rows.has(id)))))continue
			const tags=sides.map(es=>new Set(es.flatMap(e=>e.lineIds.filter(k=>rows.has(k)).map(k=>rows.get(k)))))
			if(tags.some(t=>t.size>1))continue
			const cuts=[...new Set(tags.flatMap(t=>[...t]))]
			if(new Set(cuts.map(k=>k.split('/')[0])).size!==1)continue
			const actual=ordered(tags.map(set=>new Set([...set].filter(k=>hit.has(k)))))
			if(!consecutive(cuts[0],actual))continue
			const i=path[0],row=[...tags[0]][0]
			for(const neck of sides[0]){
				const j=other(neck,i)
				if(path.includes(j)||j===end)continue
				const arms=adj[j].filter(t=>t!==neck)
				if(arms.length!==2)continue
				const leaves=arms.filter(t=>g.nodes[other(t,j)].degree===1)
				const common=neck.lineIds.filter(id=>free(id)&&id!==l.id&&arms.every(t=>t.lineIds.includes(id)))
				if(common.length!==1)continue
				const shared=chain[0].lineIds.includes(common[0])
				if(leaves.length===2){
					if(!shared&&(!row||hit.has(row)))continue
				}else if(leaves.length===1){
					if(!shared||ends.length!==1||!row)continue
					if(!arms.some(t=>!leaves.includes(t)&&t.lineIds.some(id=>rows.get(id)===row)))continue
					if(!sides[0].some(t=>t!==neck&&t.lineIds.some(id=>rows.get(id)===row)))continue
				}else continue
				const xy=[g.nodes[j].x,g.nodes[j].y].map(Math.round)
				if(!im.v[xy[1]*im.width+xy[0]])continue
				out.push({line:l.id,staff:Number(actual[0].split('/')[0]),cuts:actual,xy,
					source:leaves.length===2?'fork':'return',contact:'graph',region:j,
					support:common[0],route:[...chain.slice().reverse().map(e=>e.id),neck.id],arms:arms.map(e=>e.id)})
			}
		}
	}
	// Paired switches must agree on both the staff crossings and an actual
	// shared edge. A shared staff ID alone is insufficient.
	for(const s of switches){
		if(s.source==='paired'){
			const partners=switches.filter(t=>t.source==='paired'&&t.line!==s.line&&t.support!==s.support&&t.anchor===s.anchor&&
				t.cuts.join()===s.cuts.join()&&t.arms.some(i=>s.arms.includes(i)))
			if(partners.length!==1)continue
			s.partner=partners[0].line
		}
		out.push(s)
	}
	return resolve(out)
}

function resolve(out){
	const unique=out.filter(z=>!out.some(t=>t!==z&&(t.line===z.line||t.region===z.region||t.support===z.support)))
	return out.map(z=>{
		const mutual=z.partner===undefined||unique.some(t=>t.line===z.partner&&t.partner===z.line)
		return {...z,pending:!unique.includes(z)||!mutual}
	})
}
function ordered(contacts){
	if(contacts.some(set=>set.size>1))return []
	const sequence=contacts.flatMap(set=>[...set])
	return sequence.filter((k,i)=>!i||k!==sequence[i-1])
}

function consecutive(anchor,hit){
	if(hit.length<2)return false
	const [staff]=anchor.split('/')
	if([...hit].some(k=>k.split('/')[0]!==staff))return false
	const indices=hit.map(k=>Number(k.split('/')[1]))
	const step=Math.sign(indices[1]-indices[0])
	return step!==0&&indices.every((v,i)=>!i||v===indices[i-1]+step)
}

function joined(l,h,im){
	const {shared}=require('./orphans')
	const ink=pt=>im.v[Math.round(pt[1])*im.width+Math.round(pt[0])]
	const touches=(p,q)=>ink(p)&&ink(q)&&(shared(p,q,im)||
		[0,1].every(k=>Math.abs(Math.round(p[k])-Math.round(q[k]))<=1))
	return [l.points[0],l.points.at(-1)].filter(p=>[h.points[0],h.points.at(-1)].some(q=>touches(p,q))).length===1
}
module.exports={junctions,paths,joined,continuations,resolve,ordered,consecutive}
