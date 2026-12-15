'use strict'
const {geometry}=require('./crossings')

// Peel leaves on a temporary incidence graph. Self-loops contribute two ends.
function cycle(edges){
	const adj=new Map(),remaining=new Set(edges)
	for(const e of edges)for(const i of [e.a,e.b]){
		if(!adj.has(i))adj.set(i,[])
		adj.get(i).push(e)
	}
	if(!adj.size||adj.size!==edges.length)return []
	const seen=new Set([edges[0].a])
	for(const i of seen)for(const e of adj.get(i))seen.add(e.a===i?e.b:e.a)
	if(seen.size!==adj.size)return []
	const leaves=[...adj.keys()].filter(i=>adj.get(i).length===1)
	for(const i of leaves){
		const e=adj.get(i)[0]
		remaining.delete(e)
		const j=e.a===i?e.b:e.a
		adj.set(j,adj.get(j).filter(x=>x!==e))
		if(adj.get(j).length===1)leaves.push(j)
	}
	return [...remaining]
}

// Split at articulation vertices. Track the parent edge, not its endpoints,
// because two parallel edges are a legitimate cycle.
function blocks(edges){
	const adj=new Map(),time=new Map(),low=new Map(),stack=[],rings=[]
	for(const e of edges){
		if(e.a===e.b){rings.push([e]);continue}
		for(const i of [e.a,e.b]){
			if(!adj.has(i))adj.set(i,[])
			adj.get(i).push(e)
		}
	}
	function visit(i,parent){
		time.set(i,time.size)
		low.set(i,time.get(i))
		for(const e of adj.get(i)){
			if(e===parent)continue
			const j=e.a===i?e.b:e.a
			if(!time.has(j)){
				stack.push(e)
				visit(j,e)
				low.set(i,Math.min(low.get(i),low.get(j)))
				if(low.get(j)>=time.get(i)){
					const part=[]
					do{part.push(stack.pop())}while(part.at(-1)!==e)
					if(part.length>1&&cycle(part).length)rings.push(part)
				}
			}else if(time.get(j)<time.get(i)){
				stack.push(e)
				low.set(i,Math.min(low.get(i),time.get(j)))
			}
		}
	}
	for(const i of adj.keys())if(!time.has(i))visit(i,null)
	return rings
}

function loops({relations:r,res},im){
	const {shape,meets}=geometry(im)
	const g=res.graph
	const rows=new Map(r.staves.flatMap(t=>t.rows.flatMap((row,i)=>row.lineIds.map(id=>[id,t.id+'/'+i]))))
	const reserved=new Set([...rows.keys(),...[...r.stems,...r.beams,...r.barlines].flatMap(t=>t.lineIds)])
	const lines=new Map(res.lines.map(l=>[l.id,l]))
	const staff=[...rows].filter(([id])=>lines.has(id)).map(([id,key])=>[key,shape(lines.get(id).points)])
	const at=new Map()
	for(const e of g.edges)for(const id of e.lineIds)if(rows.has(id))for(const i of [e.a,e.b]){
		if(!at.has(i))at.set(i,[])
		at.get(i).push([e,rows.get(id)])
	}
	const incident=new Map()
	for(const e of g.edges)for(const id of e.lineIds){
		if(!incident.has(id))incident.set(id,new Set())
		incident.get(id).add(e.a).add(e.b)
	}
	const strokes=new Map(r.unexplained.filter(u=>u.kind==='trăsătură').map(u=>[u.id,u]))
	const seen=new Set(),out=[]
	for(const u of strokes.values()){
		if(seen.has(u))continue
		const component=new Set([u])
		for(const v of component)for(const i of v.touches.strokes)if(strokes.has(i))component.add(strokes.get(i))
		const parts=[...component]
		for(const v of parts)seen.add(v)
		if(parts.some(v=>['heads','beams','stems','barlines'].some(k=>v.touches[k].length)))continue
		const edges=parts.flatMap(v=>v.edges).map(i=>g.edges[i])
		const rings=blocks(edges),candidates=[]
		const vertices=new Set(edges.flatMap(e=>[e.a,e.b]))
		if(!rings.length||rings.length!==edges.length-vertices.size+1)continue
		for(const ring of rings){
			const core=new Set(ring.flatMap(e=>[e.a,e.b]))
			const contacts=ids=>new Set([...ids].flatMap(i=>(at.get(i)||[]).filter(([e])=>!edges.includes(e)).map(t=>t[1])))
			const here=contacts(core)
			const choices=[]
			for(const id of new Set(parts.flatMap(v=>v.lineIds))){
				const l=lines.get(id)
				if(!l||reserved.has(id)||l.gaps)continue
				const ns=new Set(edges.filter(e=>e.lineIds.includes(id)).flatMap(e=>[e.a,e.b]))
				if(![...ns].some(i=>core.has(i)))continue
				const outside=contacts([...ns].filter(i=>!core.has(i)))
				const line=shape(l.points)
				const cuts=new Set(staff.filter(([k,s])=>outside.has(k)&&!here.has(k)&&meets(line,s)).map(t=>t[0]))
				const owners=new Set([...cuts,...here].map(k=>Number(k.split('/')[0])))
				if(owners.size!==1)continue
				const [owner]=owners
				if(![...cuts].some(k=>cuts.has(owner+'/'+(Number(k.split('/')[1])+1))))continue
				const last=r.staves.find(t=>t.id===owner).rows.length-1
				const borders=[owner+'/0',owner+'/'+last]
				const all=new Set([...incident.get(id)].flatMap(i=>(at.get(i)||[]).map(t=>t[1])))
				if(borders.every(k=>all.has(k)))continue
				if(!here.size&&!borders.some(k=>cuts.has(k)))continue
				const arms=edges.filter(e=>e.lineIds.includes(id)&&core.has(e.a)!==core.has(e.b))
				if(arms.length!==1)continue
				choices.push({line:id,staff:owner,cuts:[...cuts]})
			}
			if(choices.length!==1)continue
			candidates.push({...choices[0],ring})
		}
		if(candidates.length!==1)continue
		const {line,staff:owner,cuts}=candidates[0]
		if(rings.length>1){
			const ends=[...vertices].filter(i=>g.nodes[i].degree===1)
			if(ends.length!==1||!incident.get(line).has(ends[0]))continue
			const cyclic=new Set(rings.flat())
			if(edges.some(e=>!cyclic.has(e)&&!e.lineIds.includes(line)))continue
			if(!rings.every(a=>a.some(e=>e.lineIds.includes(line))))continue
			const nodes=rings.flatMap(a=>[...new Set(a.flatMap(e=>[e.a,e.b]))])
			if(new Set(nodes).size!==nodes.length)continue
		}
		const heads=rings.map(ring=>representative(ring,im))
		if(heads.every(Boolean))out.push({line,staff:owner,cuts,heads})
	}
	return out.filter(z=>!out.some(t=>t!==z&&t.line===z.line))
}
function representative(ring,im){
	const pts=ring.flatMap(e=>e.points).map(pt=>pt.map(Math.round)).filter(([x,y])=>im.v[y*im.width+x])
	if(!pts.length)return null
	// Choose a representative ink sample only after establishing incidence.
	const center=[0,1].map(i=>pts.reduce((a,p)=>a+p[i],0)/pts.length)
	const dist=([x,y])=>(x-center[0])**2+(y-center[1])**2
	const xy=pts.sort((a,b)=>dist(a)-dist(b)||a[0]-b[0]||a[1]-b[1])[0]
	return {xy,ring:ring.map(e=>e.id)}
}
module.exports={cycle,blocks,loops}
