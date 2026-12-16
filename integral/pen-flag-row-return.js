'use strict'
const {primitives}=require('./pen-motifs')
const {sampled,supported}=require('./anchor-cycle')
const only=xs=>xs.length===1?xs[0]:undefined
const other=(e,v)=>e.a+e.b-v
const xy=n=>[n.x,n.y]
function candidates({res,relations:r},im){
	const g=res.graph,{at,edges}=primitives(res),out=[],points=new Map()
	for(const n of g.nodes){
		const k=xy(n).join()
		points.set(k,points.has(k)?null:n.id)
	}
	const U=([x,y])=>x*r.frame.d[0]+y*r.frame.d[1]
	const V=([x,y])=>x*r.frame.n[0]+y*r.frame.n[1]
	const ink=([x,y])=>im.v[Math.round(y)*im.width+Math.round(x)]
	const occupied=new Set(r.signals.flatMap(t=>(t.items||[]).filter(i=>i.kind==='trăsătură').map(i=>i.id)))
	const claimed=new Set(r.symbols.flatMap(t=>t.edges||[]))
	const strokes=r.unexplained.filter(t=>t.kind==='trăsătură'&&t.edges?.length)
	for(const s of r.stems){
		if(!s.headPoint||!s.freePoint||s.beams.length||s.beamCount||s.heads.length!==1)continue
		const base=points.get(s.headPoint.join()),tip=points.get(s.freePoint.join())
		if(base==null||tip==null||base===tip)continue
		const st=r.staves.find(t=>t.id===s.staff),h=r.heads.find(q=>q.id===s.heads[0])
		if(!st||!h||h.staff!==s.staff||only(h.stems)!==s.id)continue
		const link=only(r.links.headStem.filter(t=>t.headId===h.id||t.stemId===s.id))
		if(link?.headId!==h.id||link.stemId!==s.id)continue
		if(Object.entries(r.links).some(([k,a])=>k!=='headStem'&&Array.isArray(a)&&a.some(t=>
			t.head===h.id||t.headId===h.id||t.stem===s.id||t.stemId===s.id)))continue
		if(r.signals.some(t=>(t.stems?.includes(s.id)||t.heads?.includes(h.id))&&t.kind!=='grindă-ambiguă'))continue
		const row=e=>st.rows.some(t=>t.lineIds.some(k=>edges.get(e.id).includes(k)))
		const shaft=e=>s.lineIds.some(i=>edges.get(e.id).includes(i))
		const first=only(at.get(base)?.filter(e=>other(e,base)===tip&&shaft(e))||[])
		if(!first)continue
		let origin=base,last=tip,loop
		const visited=new Set(),rail=[first]
		while(!visited.has(origin)){
			visited.add(origin)
			const e=only(at.get(origin).filter(e=>shaft(e)&&other(e,origin)!==last&&!row(e)))
			if(!e)break
			let v=other(e,origin)
			const path=[e]
			while(at.get(v)?.length===2&&!at.get(v).some(row)){
				const next=only(at.get(v).filter(t=>!path.includes(t)))
				if(!next)break
				v=other(next,v)
				path.push(next)
			}
			const closing=only(at.get(origin).filter(t=>row(t)&&other(t,origin)===v))
			if(closing){
				loop={path,closing}
				break
			}
			if(!path.every(shaft))break
			rail.push(...path)
			last=origin
			origin=v
		}
		if(!loop||!supported([...rail,...loop.path,loop.closing],g.nodes,im))continue
		if(loop.path.some(e=>claimed.has(e.id)||strokes.some(t=>t.edges.includes(e.id))))continue
		const u=U(s.freePoint),side=Math.sign(V(s.freePoint)-V(s.headPoint))
		const limits=[...r.stems.filter(t=>t!==s&&t.staff===s.staff&&t.freePoint).map(t=>U(t.freePoint)),
			...r.barlines.filter(t=>t.staves.includes(s.staff)).map(t=>t.U)]
		const lo=Math.max(...limits.filter(x=>x<u)),hi=Math.min(...limits.filter(x=>x>u))
		if(!side||!Number.isFinite(lo)||!Number.isFinite(hi)||limits.includes(u))continue
		const eligible=t=>!t.class&&!occupied.has(t.id)&&t.assignedStem==null&&t.touches&&
			!['heads','stems','beams','barlines','masses'].some(k=>t.touches[k].length)&&
			t.edges.every(i=>!claimed.has(i)&&g.edges[i].points.every(p=>lo<U(p)&&U(p)<hi&&(V(p)-V(s.freePoint))*side>0))
		const bodies=[]
		for(const t of strokes.filter(eligible)){
			const hits=t.touches.rows
			if(hits.length===2&&hits.every(([id])=>id===s.staff)&&Math.abs(hits[0][1]-hits[1][1])===1){
				const e=g.edges[only(t.edges)]
				if(!e||![e.a,e.b].every(v=>at.get(v).filter(row).length===2))continue
				const a=side*V(xy(g.nodes[e.a])),b=side*V(xy(g.nodes[e.b]))
				if(a!==b)bodies.push({point:a>b?e.a:e.b,body:[t]})
			}else if(!hits.length&&!t.staves.length){
				const group=strokes.filter(q=>t.touches.strokes.includes(q.id))
				if(group.length<3||t!==group[0]||group.some(q=>!eligible(q)||q.staves.length||q.edges.length!==1))continue
				const es=group.map(q=>g.edges[q.edges[0]])
				const point=only([es[0].a,es[0].b].filter(v=>at.get(v).length===es.length&&es.every(e=>
					(e.a===v||e.b===v)&&at.get(other(e,v)).length===1)))
				if(point!==undefined)bodies.push({point,body:group})
			}
		}
		const ranges=bodies.map(t=>{
			const vs=t.body.flatMap(z=>z.edges.flatMap(i=>g.edges[i].points.map(p=>side*V(p))))
			return {...t,start:Math.min(...vs),end:Math.max(...vs)}
		})
		const body=only(ranges.filter(t=>ranges.every(q=>q===t||t.end<q.start)))
		if(!body)continue
		const tail=body.body.flatMap(t=>t.edges)
		if(!supported(tail.map(i=>g.edges[i]),g.nodes,im))continue
		const target=xy(g.nodes[body.point])
		const paper=sampled({points:[s.freePoint,target]}).points.filter(p=>!ink(p))
		if(!paper.length)continue
		out.push({stem:s.id,head:h.id,staff:s.staff,base,tip,point:body.point,shaft:rail.map(e=>e.id),
			arm:loop.path.map(e=>e.id),closing:loop.closing.id,tail,body:body.body.map(t=>t.id),alternatives:ranges.filter(t=>t!==body).map(t=>t.point),paper})
	}
	return out.filter(p=>!out.some(q=>q!==p&&(p.body.some(i=>q.body.includes(i))||p.arm.some(i=>q.arm.includes(i)))))
}
function apply({res,relations:r},p){
	const s=r.stems.find(t=>t.id===p.stem),i=r.heads.findIndex(t=>t.id===p.head)
	const k=r.links.headStem.findIndex(t=>t.stemId===p.stem)
	const body=r.unexplained.filter(t=>t.kind==='trăsătură'&&p.body.includes(t.id))
	const prior=structuredClone({stem:s,head:r.heads[i],link:r.links.headStem[k],body})
	const source='pen-flag-row-return',shared={hypothesis:true,source}
	const {x,y}=res.graph.nodes[p.point]
	r.heads[i]={...shared,id:p.head,staff:p.staff,stems:[p.stem],x,y,size:[0,0],pos:null,duration:null,alternatives:[{fill:'unresolved'}]}
	r.links.headStem[k]={...shared,stemId:p.stem,headId:p.head,contact:'gap'}
	const {headPoint,freePoint}=s
	Object.assign(s,{...shared,headPoint:freePoint,freePoint:headPoint,dir:s.dir==='sus'?'jos':s.dir==='jos'?'sus':null})
	for(const t of body)t.touches.heads.push(p.head)
	const kind='trăsătură',id=1+Math.max(-1,...r.unexplained.map(t=>t.id))
	const lineIds=[...new Set(p.arm.flatMap(i=>res.graph.edges[i].lineIds))]
	r.unexplained.push({...shared,kind,id,edges:p.arm,staves:[p.staff],lineIds,
		touches:{stems:[s.id],heads:[],barlines:[],rows:[],masses:[],beams:[],strokes:[]}})
	r.signals.push({...shared,kind:'polaritate-ambiguă',heads:[p.head],stems:[p.stem],prior,proof:p})
	r.signals.push({...shared,kind:'steag-ambiguu',heads:[p.head],stems:[p.stem],flags:1,
		items:[{kind,id}],readings:['fără steag','un steag'],proof:p})
}
module.exports={candidates,apply}
