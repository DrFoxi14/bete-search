'use strict'
const {chain}=require('./beam-lanes')
const {primitives}=require('./pen-motifs')
const {supported}=require('./anchor-cycle')
const {pixels}=require('./gap-mass')
const {separates}=require('./pen-flag-fork')
const only=a=>a.length===1?a[0]:undefined
const distinct=a=>[...new Set(a)]
function candidates({res,relations:r},im){
	const g=res.graph,{at,edges}=primitives(res),out=[],byEdge=new Map()
	const rows=new Set(r.staves.flatMap(t=>t.rows.flatMap(q=>q.lineIds)))
	const row=e=>edges.get(e.id).some(k=>rows.has(k))
	const loc=p=>p&&only(g.nodes.filter(n=>n.x===p[0]&&n.y===p[1]))
	const taken=new Set(r.symbols.flatMap(t=>t.edges||[]))
	const points=new Map()
	for(const s of r.stems){
		const h=r.heads.find(q=>q.id===only(s.heads))
		if(!h||h.hollow!==false||only(h.stems)!==s.id||s.beams.length||s.beamCount||h.alternatives?.some(a=>a.fill!=null))continue
		const a=loc(s.headPoint),b=loc(s.freePoint)
		if(!a||!b||a===b)continue
		for(const v of [a.id,b.id]){
			if(!points.has(v))points.set(v,[])
			points.get(v).push({s,h,a,b})
		}
	}
	for(const f of g.faces)if(f.runs.length)for(const id of f.boundary.edges){
		if(!byEdge.has(id))byEdge.set(id,[])
		byEdge.get(id).push(f)
	}
	for(const [id,adjacent] of byEdge)for(const [i,left] of adjacent.entries())for(const right of adjacent.slice(i+1)){
		const faces=[left,right]
		const ids=distinct(faces.flatMap(f=>f.boundary.edges))
		if(id!==faces[0].boundary.edges.find(i=>faces[1].boundary.edges.includes(i)))continue
		const ms=distinct(faces.flatMap(f=>f.boundary.masses))
		if(ms.length>1)continue
		const m=g.masses[ms[0]]
		const port=v=>m?.nodes.includes(v)?m.nodes[0]:v
		const incident=new Map()
		for(const i of ids){
			const e=g.edges[i]
			if(port(e.a)===port(e.b))continue
			for(const j of [port(e.a),port(e.b)]){
				if(!incident.has(j))incident.set(j,new Set())
				incident.get(j).add(e)
			}
		}
		const queue=new Set([...incident.keys()].filter(j=>incident.get(j).size===1))
		for(const v of queue)for(const e of incident.get(v))for(const j of [port(e.a),port(e.b)]){
			incident.get(j).delete(e)
			if(incident.get(j).size===1)queue.add(j)
		}
		const joints=[...incident.keys()].filter(v=>incident.get(v).size>2)
		if(joints.length!==2||joints.some(v=>incident.get(v).size!==3))continue
		const [a,b]=joints,paths=[]
		for(const first of incident.get(a)){
			let v=a,e=first
			const path=[]
			while(e&&v!==b&&!path.includes(e)){
				path.push(e)
				v=port(e.a)===v?port(e.b):port(e.a)
				e=only([...incident.get(v)].filter(q=>q!==e))
			}
			if(v===b)paths.push(path)
		}
		if(paths.length!==3)continue
		const core=paths.flat(),vs=distinct(core.flatMap(e=>[e.a,e.b]))
		if(core.some(e=>taken.has(e.id)))continue
		const anchors=distinct(vs.flatMap(v=>points.get(v)||[]))
		if(!anchors.length)continue
		const nodes=g.nodes.slice()
		if(m)for(const j of m.nodes)nodes[j]={...g.nodes[j],pixels:[...nodes[j].pixels,...pixels(m)]}
		const paper=distinct(paths.map((_,i)=>separates(paths.filter((_,k)=>k!==i).flat(),{nodes},im)?.join()).filter(Boolean))
		if(paper.length<2)continue
		for(const {s,h,a:head,b:tip} of anchors){
			const owns=e=>edges.get(e.id).some(k=>s.lineIds.includes(k))
			const proof=[...core]
			let reverse,replacement
			if(!m&&joints.includes(head.id)&&!vs.includes(tip.id)){
				const parallel=paths.filter(t=>t.length===1)
				if(core.some(row)||parallel.length!==2||!parallel.some(t=>owns(t[0])))continue
				const shaft=only(at.get(head.id).filter(e=>!core.includes(e)&&owns(e)))
				if(!shaft||!vs.some(v=>nodes[v].through.some(pair=>pair.every(k=>row(g.edges[k])))))continue
				proof.push(shaft)
			}else if(m&&vs.includes(tip.id)&&!vs.includes(head.id)&&joints.includes(port(m.nodes[0]))){
				if(!paths.some(t=>t.length===1&&row(t[0]))||!core.some(owns))continue
				const start=only(m.nodes.flatMap(v=>(at.get(v)||[]).filter(e=>owns(e)&&!core.includes(e)&&!row(e)).map(e=>({v,e}))))
				if(!start)continue
				let {v,e}=start
				const seen=new Set()
				while(e&&!seen.has(v)&&v!==head.id){
					seen.add(v)
					proof.push(e)
					v=e.a+e.b-v
					const pair=only(nodes[v].through.filter(p=>p.includes(e.id)))
					e=only(at.get(v).filter(t=>t!==e&&owns(t)&&pair?.includes(t.id)))
				}
				if(v!==head.id)continue
				if([...seen].some(j=>nodes[j].through.some(pair=>pair.every(i=>row(g.edges[i])))))reverse=start.v
				else{
					const routes=[]
					for(const u of r.unexplained){
						if(u.kind!=='trăsătură'||u.assignedStem!=null||only(u.staves)!==s.staff||
							only(u.touches.stems)!==s.id||u.touches.beams.length||u.touches.barlines.length)continue
						const es=u.edges.map(i=>g.edges[i]),path=chain(es)
						if(!path||es.some(e=>core.includes(e)||taken.has(e.id)))continue
						if(path.at(-1)===tip.id)path.reverse()
						if(path[0]!==tip.id)continue
						const line=only(edges.get(es[0].id).filter(k=>!rows.has(k)&&es.every(e=>edges.get(e.id).includes(k))))
						if(line===undefined||[...r.stems,...r.barlines,...r.beams].some(t=>t.lineIds.includes(line)))continue
						const inside=path.slice(1,-1)
						if(!inside.every(j=>nodes[j].through.some(pair=>pair.every(i=>u.edges.includes(i)))))continue
						if(inside.filter(j=>nodes[j].through.some(pair=>pair.every(i=>row(g.edges[i])))).length<2)continue
						routes.push({stroke:u.id,root:tip.id,tip:path.at(-1),line,es})
					}
					const route=only(routes)
					if(!route)continue
					const {es,...info}=route
					proof.push(...es)
					replacement=info
				}
			}else continue
			if(!supported(proof,nodes,im))continue
			if(out.some(q=>q.head===h.id&&q.edges.length===proof.length&&proof.every(e=>q.edges.includes(e.id))))continue
			out.push({head:h.id,stem:s.id,paper,faces:faces.map(f=>f.id),edges:proof.map(e=>e.id),...(reverse===undefined?{}:{reverse}),...(replacement?{replacement}:{})})
		}
	}
	return out.filter(p=>!out.some(q=>q!==p&&p.head===q.head))
}
function apply({res,relations:r},p){
	const h=r.heads.find(q=>q.id===p.head),s=r.stems.find(q=>q.id===p.stem)
	const link=r.links.headStem.find(t=>t.headId===h.id&&t.stemId===s.id)
	const prior=structuredClone({head:h,stem:s,link})
	h.alternatives=[...(h.alternatives||[]),{fill:'gol',source:'pen-twin-face'}]
	h.duration=null
	h.hypothesis=true
	if(p.reverse!==undefined||p.replacement){
		const route=p.replacement
		const a=res.graph.nodes[route?route.root:p.reverse]
		const b=route?res.graph.nodes[route.tip]:{x:s.headPoint[0],y:s.headPoint[1]}
		if(route){
			const u=r.unexplained.find(t=>t.kind==='trăsătură'&&t.id===route.stroke)
			prior.stroke=structuredClone(u)
			u.assignedStem=s.id
			s.lineId=route.line
			s.lineIds=[route.line]
		}
		for(const k of ['dir','u','vTop','vBottom','length','inkPath'])delete s[k]
		Object.assign(s,{headPoint:[a.x,a.y],freePoint:[b.x,b.y],x1:a.x,y1:a.y,x2:b.x,y2:b.y,hypothesis:true})
		r.links.headStem[r.links.headStem.indexOf(link)]={headId:h.id,stemId:s.id,contact:route?'joint':'mass',hypothesis:true}
	}
	r.signals.push({kind:'umplere-ambiguă',source:'pen-twin-face',heads:[p.head],stems:[p.stem],proof:p,prior,
		readings:['cap plin','cap gol'],hypothesis:true})
}
module.exports={candidates,apply}
