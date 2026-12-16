'use strict'
const {evidence}=require('./beam-lanes')
const {singlePath}=require('./chord-path')
const ends=e=>[e.a,e.b]
const other=(e,v)=>e.a===v?e.b:e.a
const ids=es=>es.map(e=>e.id)
const unique=a=>[...new Set(a)]
const key=p=>p.join('/')
const center=a=>[0,1].map(i=>a.reduce((s,p)=>s+p[i],0)/a.length)
function paths(edges,a,b){
	const out=[]
	function walk(v,sites,es){
		if(v===b){
			out.push({sites,es})
			return
		}
		for(const e of edges){
			if(!ends(e).includes(v))continue
			const w=other(e,v)
			if(!sites.includes(w))walk(w,[...sites,w],[...es,e])
		}
	}
	walk(a,[a],[])
	return out
}
// Use only the orientation of a circuit, never the size it encloses.
function winding(g,a,b){
	function points({sites,es}){
		return sites.flatMap((v,i)=>{
			const {x,y}=g.nodes[v],edge=es[i]
			return [[x,y],...(!edge?[]:edge.a===v?edge.points:[...edge.points].reverse())]
		})
	}
	const ring=[...points(a),...points(b).reverse()]
	const [x,y]=ring[0]
	let sign=0
	for(let i=1;i<ring.length;i++){
		const [u,v]=ring[i-1],[s,t]=ring[i]
		sign+=(u-x)*(t-y)-(v-y)*(s-x)
	}
	return Math.sign(sign)
}
function separate(g,edges,first,last,valid){
	const routes=paths(edges,first,last)
	if(!routes.length)return
	const gates=routes[0].sites.filter(v=>routes.every(p=>p.sites.includes(v)))
	const lanes=[[],[]]
	for(let i=1;i<gates.length;i++){
		const a=gates[i-1],b=gates[i],parts=new Map()
		for(const path of routes){
			const x=path.sites.indexOf(a),y=path.sites.indexOf(b)
			if(x>=y)return
			const es=path.es.slice(x,y)
			parts.set(ids(es).join('/'),{es,sites:path.sites.slice(x,y+1)})
		}
		const choices=[]
		for(const p of parts.values())for(const q of parts.values()){
			if(p.es.some(e=>q.es.includes(e))||p.sites.slice(1,-1).some(v=>q.sites.includes(v)))continue
			if(winding(g,p,q)>0)choices.push([p,q])
		}
		if(choices.length!==1)return
		choices[0].forEach((p,j)=>lanes[j].push(...p.es))
	}
	if(!lanes.every(valid))return
	return {gates,lanes}
}
function cycles(ctx,im){
	const {g,r,rows,isolated}=ctx
	const {byId,valid,ink,incident}=evidence(ctx,im)
	const U=([x,y])=>x*r.frame.d[0]+y*r.frame.d[1]
	const V=([x,y])=>x*r.frame.n[0]+y*r.frame.n[1]
	const xy=v=>[g.nodes[v].x,g.nodes[v].y]
	const at=(v,p)=>key(xy(v))===key(p)
	const claimed=new Set(r.symbols.flatMap(s=>s.edges||[]))
	const loops=[]
	for(const s of isolated){
		if(s.heads.length!==1||!s.headPoint||!s.freePoint)continue
		const h=r.heads.find(h=>h.id===s.heads[0])
		if(!h||h.stems.length!==1||h.stems[0]!==s.id||h.staff!==s.staff)continue
		if(r.links.accidentalHead.some(t=>t.head===h.id)||r.signals.some(t=>t.stems?.includes(s.id)||t.heads?.includes(h.id)))continue
		if([...r.unexplained,...r.residual].some(t=>t.touches?.stems.includes(s.id)||t.stemContacts?.some(k=>k.stem===s.id)))continue
		if(r.links.beamStem.some(t=>t.stemId===s.id)||r.links.headStem.filter(t=>t.headId===h.id||t.stemId===s.id).length!==1)continue
		const es=unique(s.lineIds.flatMap(i=>ctx.edges.get(i)))
		const rings=es.filter(e=>e.a===e.b),arms=es.filter(e=>e.a!==e.b)
		if(rings.length!==1||arms.length!==2||!valid(es)||es.some(e=>claimed.has(e.id)))continue
		const [ring]=rings,v=ring.a
		if(![ring.points,[...ring.points].reverse()].some(p=>key(center(p))===key([h.x,h.y])))continue
		if(incident[v].some(e=>!es.includes(e))||g.nodes[v].masses.length)continue
		if(!arms.every(e=>ends(e).includes(v)&&incident[other(e,v)].length===1&&!g.nodes[other(e,v)].masses.length))continue
		if(![s.freePoint,s.headPoint].every(p=>arms.some(e=>at(other(e,v),p))))continue
		loops.push({s,h,edges:ids(es).sort((a,b)=>a-b)})
	}
	const out=[]
	for(const signal of r.signals){
		const p=signal.proof
		if(signal.kind!=='grindă-ambiguă'||!p?.ledgers||p.paths?.length!==2||p.beams?.length!==1)continue
		const b=r.beams.find(b=>b.id===p.beams[0])
		if(!b||!r.beamGroups.some(a=>a.length===b.stems.length&&a.every(i=>b.stems.includes(i))))continue
		const ss=b.stems.map(i=>r.stems.find(s=>s.id===i))
		if(ss.some(s=>s.staff!==p.staff||s.beams.length!==1||s.beams[0]!==b.id||!s.freePoint||!s.headPoint))continue
		const missing=ss.filter(s=>!s.heads.length)
		if(missing.length!==1||ss.some(s=>s.heads.length>1))continue
		const [end]=missing,dir=Math.sign(U(end.freePoint)-U(xy(p.tip)))
		const order=[...ss].sort((a,b)=>dir*(U(a.freePoint)-U(b.freePoint)))
		if(!dir||order.at(-1)!==end||order[0].id!==signal.stems[0])continue
		if(r.signals.some(t=>t!==signal&&(t.beamId===b.id||t.stems?.includes(end.id)&&
			(!['tijă-din-punte','grindă-din-punte'].includes(t.kind)||t.stems.length!==1))))continue
		const peer=order.at(-2),side=Math.sign(V(end.headPoint)-V(end.freePoint))
		if(!side||side*(V(peer.headPoint)-V(peer.freePoint))<=0)continue
		const options=loops.filter(({s,h})=>s.staff===p.staff&&
			[s.freePoint,s.headPoint,[h.x,h.y]].every(q=>side*(V(q)-V(end.headPoint))>0&&dir*(U(q)-U(peer.headPoint))>0)&&
			side*(V(s.headPoint)-V(s.freePoint))>0&&dir*(U(end.headPoint)-U(s.freePoint))>0)
		if(options.length!==1)continue
		const [{s,h,edges:loop}]=options
		const rails=unique(b.lineIds.flatMap(i=>ctx.edges.get(i))).filter(e=>e.a!==e.b&&!e.lineIds.some(i=>rows.has(i)))
		const sites=unique(rails.flatMap(ends))
		const contacts=order.map((s,i)=>i===0?[p.tip]:sites.filter(v=>at(v,s.freePoint)))
		if(contacts.some(a=>a.length!==1))continue
		const vs=contacts.flat(),split=separate(g,rails,p.tip,vs.at(-1),valid)
		if(!split)continue
		const {lanes,gates}=split
		const bridges=[]
		let conflict=false
		for(const es of lanes){
			const vertices=[p.tip]
			for(const e of es)vertices.push(other(e,vertices.at(-1)))
			let last=-1
			for(const v of vs){
				let site=v
				if(!vertices.includes(v)){
					const joins=rails.filter(e=>ends(e).includes(v)&&!lanes.flat().includes(e)&&vertices.includes(other(e,v)))
					if(joins.length!==1||!valid(joins)){conflict=true;break}
					bridges.push(joins[0])
					site=other(joins[0],v)
				}
				const pos=vertices.indexOf(site)
				if(pos<=last){conflict=true;break}
				last=pos
			}
		}
		if(conflict||[...lanes.flat(),...bridges].some(e=>claimed.has(e.id)))continue
		if(!p.paths.every(a=>lanes.some(es=>a.every(i=>es.includes(byId.get(i))||bridges.includes(byId.get(i))))))continue
		const lines=lanes.map(es=>b.lineIds.filter(i=>ink(i).length&&ink(i).every(e=>es.includes(e))).sort((a,b)=>a-b))
		if(lines.some(a=>!a.length))continue
		const stemEdges=unique(end.lineIds.flatMap(i=>ctx.edges.get(i)))
		const tips=unique(stemEdges.flatMap(ends)).filter(v=>at(v,end.headPoint))
		if(tips.length!==1||incident[tips[0]].length!==1)continue
		const shaft=singlePath(stemEdges.map(e=>({ends:ends(e),e})),vs.at(-1),tips[0])
		if(!shaft||shaft.route.some(t=>claimed.has(t.e.id))||!valid(shaft.route.map(t=>t.e)))continue
		const links=shaft.vertices.slice(1,-1).flatMap(v=>incident[v].filter(e=>other(e,v)===vs.at(-2)&&
			e.lineIds.some(i=>rows.get(i)?.startsWith(p.staff+'/'))))
		if(links.length!==1||!valid(links))continue
		const touches=[...r.unexplained,...r.residual].filter(t=>t.touches?.beams?.includes(b.id))
		if(touches.some(t=>!lanes.every(es=>es.some(e=>ends(e).some(v=>incident[v].some(a=>t.edges?.includes(a.id)))))))continue
		out.push({staff:p.staff,beam:b.id,stems:ids(order),target:end.id,retire:s.id,head:h.id,loop,gates,bridges:ids(bridges),lanes:lanes.map(ids),
			lines,shared:b.lineIds.filter(i=>!lines.flat().includes(i)).sort((a,b)=>a-b),shaft:shaft.route.map(t=>t.e.id),row:links[0].id})
	}
	return out.filter(c=>!out.some(t=>t!==c&&(t.retire===c.retire||t.beam===c.beam)))
}
module.exports={cycles,separate}
