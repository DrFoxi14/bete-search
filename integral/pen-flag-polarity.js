'use strict'
const {primitives}=require('./pen-motifs')
const {span}=require('./bridge-path')
const {supported}=require('./anchor-cycle')
const only=xs=>xs.length===1?xs[0]:undefined
function candidates({res,relations:r},im){
	const g=res.graph,{at,edges}=primitives(res),out=[],points=new Map()
	for(const n of g.nodes){
		const k=[n.x,n.y].join()
		points.set(k,points.has(k)?null:n.id)
	}
	for(const s of r.stems){
		if(!s.freePoint||!s.headPoint||s.beams.length||s.beamCount)continue
		const base=points.get(s.headPoint.join()),tip=points.get(s.freePoint.join())
		if(base==null||tip==null||base===tip)continue
		// A row junction may split the path to the common mass.
		// Accept only a single port reached by redundant routes.
		const ends=at.get(base)||[]
		const ports=[...new Set(ends.map(e=>e.a+e.b-base))].filter(v=>v!==base&&g.nodes[v].masses.length===1&&
			ends.filter(e=>e.a+e.b-base===v).length>1)
		const pole=g.nodes[base].masses.length?base:only(ports)
		if(pole===undefined)continue
		const join=ends.filter(e=>pole!==base&&e.a+e.b-base===pole)
		if(join.length&&(!only(join.filter(e=>edges.get(e.id).some(i=>s.lineIds.includes(i))))||!supported(join,g.nodes,im)))continue
		const m=g.masses[only(g.nodes[pole].masses)]
		if(!m||m.nodes.includes(tip))continue
		const h=r.heads.find(q=>q.id===only(s.heads)),st=r.staves.find(t=>t.id===s.staff)
		if(!h||!st||only(h.stems)!==s.id||h.staff!==s.staff)continue
		const signals=r.signals.filter(t=>t.stems?.includes(s.id)||t.heads?.includes(h.id))
		if(signals.some(t=>!['umplere-ambiguă','steag-ambiguu','punte-deschisă'].includes(t.kind)||t.stems?.some(i=>i!==s.id)||t.heads?.some(i=>i!==h.id)))continue
		if(s.alternatives?.some(t=>t.source!=='steag')||r.beams.some(b=>b.stems.includes(s.id)))continue
		if(Object.entries(r.links).some(([k,arr])=>k!=='headStem'&&Array.isArray(arr)&&arr.some(t=>
			t.head===h.id||t.headId===h.id||t.stem===s.id||t.stemId===s.id)))continue
		const link=only(r.links.headStem.filter(t=>t.headId===h.id||t.stemId===s.id))
		if(link?.headId!==h.id||link.stemId!==s.id)continue
		const row=e=>st.rows.flatMap((t,i)=>edges.get(e.id).some(k=>t.lineIds.includes(k))?[i]:[])
		const rows=v=>new Set((at.get(v)||[]).flatMap(row))
		const path=span(g.edges.filter(e=>edges.get(e.id).some(i=>s.lineIds.includes(i))),[base,tip])
		if(!path)continue
		const es=path.route.map(t=>only(t.edges)),vs=path.vertices
		if(es.includes(undefined))continue
		if(vs[0]!==base){es.reverse();vs.reverse()}
		if(!supported(es,g.nodes,im))continue
		const shaftRows=vs.slice(0,-1).map(rows)
		const arms=[]
		for(const v of m.nodes)if(v!==pole)for(const e of at.get(v)||[]){
			const w=e.a+e.b-v
			if(m.nodes.includes(w)||vs.includes(w)||row(e).length||edges.get(e.id).some(k=>s.lineIds.includes(k)))continue
			const shared=[...rows(w)].filter(i=>shaftRows.some(set=>set.has(i)))
			if(shared.length!==1||!supported([e],g.nodes,im))continue
			const stroke=only(r.unexplained.filter(t=>t.kind==='trăsătură'&&t.edges?.includes(e.id)))
			if(!stroke||stroke.assignedStem!=null)continue
			arms.push({port:v,end:w,edge:e.id,row:shared[0],stroke:stroke.id})
		}
		if(arms.length!==1)continue
		const [arm]=arms
		const outside=m.nodes.flatMap(v=>(at.get(v)||[]).filter(e=>!m.nodes.includes(e.a+e.b-v)&&!row(e).length&&
			at.get(e.a+e.b-v).length>1))
		if(!join.length){
			if(outside.length!==2||!outside.includes(es[0])||!outside.includes(g.edges[arm.edge]))continue
		}else if(only(outside.filter(e=>!join.includes(e)))!==g.edges[arm.edge]||join.some(e=>row(e).length))continue
		const inner=vs.slice(1,-1).filter(v=>rows(v).has(arm.row))
		const contact=inner.length?only(inner):rows(base).has(arm.row)?base:undefined
		if(contact===undefined)continue
		const extra=(at.get(tip)||[]).filter(e=>!es.includes(e)&&!row(e).length)
		if(extra.length>1)continue
		const tail=[]
		let point=tip
		// If the shaft stops before reaching the next row, follow the
		// unique continuation to its first row contact.
		while(!rows(point).size&&at.get(point).length!==1){
			const e=only(at.get(point).filter(t=>!es.includes(t)&&!tail.includes(t)))
			if(!e||g.nodes[point].masses.length)break
			point=e.a+e.b-point
			tail.push(e)
		}
		if(!rows(point).size&&(tail.length||at.get(point).length!==1))continue
		if(tail.length&&!supported(tail,g.nodes,im))continue
		if(g.nodes[point].masses.length||rows(point).has(arm.row))continue
		const old=signals.filter(t=>t.kind==='steag-ambiguu')
		if(extra.length&&rows(tip).size&&!old.some(t=>t.items?.some(i=>i.kind==='trăsătură'&&
			r.unexplained.some(q=>q.kind===i.kind&&q.id===i.id&&q.edges.includes(extra[0].id)))))continue
		const returning=at.get(arm.end).filter(e=>e.id!==arm.edge&&!row(e).length)
		if(!m.runs.length||!m.runs.every(([y,l,z])=>{
			for(let x=l;x<=z;x++)if(!im.v[y*im.width+x])return false
			return true
		}))continue
		const strokes=[arm.stroke]
		if(returning.length>1){
			const leaf=only(returning.filter(e=>at.get(e.a+e.b-arm.end).length===1))
			const bridge=only(returning.filter(e=>e!==leaf))
			if(!leaf||!bridge||!at.get(bridge.a+bridge.b-arm.end).some(e=>e.a+e.b-(bridge.a+bridge.b-arm.end)===contact))continue
			const mark=only(r.unexplained.filter(t=>t.kind==='trăsătură'&&t.edges?.includes(leaf.id)))
			if(!mark||mark.assignedStem!=null||mark.id===arm.stroke||!supported([bridge,leaf],g.nodes,im))continue
			strokes.push(mark.id)
		}
		if(strokes.some(i=>!supported(r.unexplained.find(t=>t.kind==='trăsătură'&&t.id===i).edges.map(k=>g.edges[k]),g.nodes,im)))continue
		if(strokes.some(i=>r.signals.some(t=>t.items?.some(q=>q.kind==='trăsătură'&&q.id===i))))continue
		if(contact===base&&(!returning.length||!returning.some(e=>edges.get(e.id).some(i=>edges.get(arm.edge).includes(i)))))continue
		if(contact===base&&returning.some(e=>edges.get(e.id).some(i=>s.lineIds.includes(i))))continue
		out.push({...(join.length?{join:join.map(e=>e.id),pole}:{}),stem:s.id,head:h.id,staff:s.staff,base,tip,mass:m.id,shaft:es.map(e=>e.id),...arm,point,tail:tail.map(e=>e.id),strokes,contact})
	}
	return out.filter(p=>!out.some(q=>q!==p&&(p.mass===q.mass||p.point===q.point||q.strokes.some(i=>p.strokes.includes(i)))))
}
function apply({res,relations:r},p){
	const s=r.stems.find(t=>t.id===p.stem),i=r.heads.findIndex(t=>t.id===p.head)
	const k=r.links.headStem.findIndex(t=>t.stemId===p.stem)
	const signals=r.signals.filter(t=>t.stems?.includes(p.stem)||t.heads?.includes(p.head))
	const prior=structuredClone({stem:s,head:r.heads[i],link:r.links.headStem[k],signals})
	const {x,y}=res.graph.nodes[p.point]
	const source='pen-flag-polarity',shared={hypothesis:true,source}
	r.heads[i]={...shared,id:p.head,staff:p.staff,stems:[p.stem],x,y,size:[0,0],pos:null,duration:null,alternatives:[{fill:'unresolved'}]}
	r.links.headStem[k]={...shared,stemId:p.stem,headId:p.head,contact:p.tail.length?'continuation':'tip'}
	const {headPoint,freePoint}=s
	Object.assign(s,{...shared,headPoint:freePoint,freePoint:headPoint,dir:s.dir==='sus'?'jos':s.dir==='jos'?'sus':null,alternatives:[]})
	r.signals=r.signals.filter(t=>!signals.includes(t))
	r.signals.push({...shared,kind:'polaritate-ambiguă',heads:[p.head],stems:[p.stem],prior,proof:p})
	for(const [j,id] of p.strokes.entries())r.signals.push({...shared,kind:'steag-ambiguu',heads:[p.head],stems:[p.stem],
		flags:j+1,items:[{kind:'trăsătură',id}],readings:['fără steag','nivel '+(j+1)],proof:p})
}
module.exports={candidates,apply}
