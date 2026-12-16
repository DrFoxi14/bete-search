'use strict'
const {primitives}=require('./pen-motifs')
const {supported}=require('./anchor-cycle')
const {pixels}=require('./gap-mass')
const only=a=>a.length===1?a[0]:undefined
const xy=n=>[n.x,n.y]
const other=(e,v)=>e.a+e.b-v
function candidates({res,relations:r},im){
	const g=res.graph,{at,edges}=primitives(res),out=[]
	const U=p=>p[0]*r.frame.d[0]+p[1]*r.frame.d[1]
	const rows=new Set(r.staves.flatMap(t=>t.rows.flatMap(q=>q.lineIds)))
	const claimed=new Set([...r.beams,...r.stems].flatMap(t=>t.lineIds))
	const reserved=new Set(r.symbols.flatMap(t=>t.edges||[]))
	const valid=es=>es.every(e=>!reserved.has(e.id))&&supported(es,g.nodes,im)
	for(const flag of r.signals.filter(t=>t.kind==='steag-ambiguu')){
		const s=r.stems.find(t=>t.id===only(flag.stems)),h=r.heads.find(t=>t.id===only(flag.heads))
		if(!s?.freePoint||!s.headPoint||!h||s.staff!==h.staff||s.beams.length||s.beamCount||only(h.stems)!==s.id||only(s.heads)!==h.id)continue
		if(s.alternatives?.some(t=>t.source!=='steag')||r.signals.some(t=>t!==flag&&(t.stems?.includes(s.id)||t.heads?.includes(h.id))))continue
		const link=only(r.links.headStem.filter(t=>t.headId===h.id||t.stemId===s.id))
		if(link?.headId!==h.id||link.stemId!==s.id||r.links.accidentalHead.some(t=>t.headId===h.id))continue
		const m=only(g.masses.filter(q=>q.x===h.x&&q.y===h.y))
		if(!m||r.symbols.some(t=>t.heads?.includes(h.id)||t.masses?.includes(m.id))||!m.runs.length||!pixels(m).every(([x,y])=>im.v[y*im.width+x]))continue
		const root=only(m.nodes.filter(i=>xy(g.nodes[i]).join()===s.headPoint.join()))
		const z=only(g.nodes.filter(v=>xy(v).join()===s.freePoint.join()))
		if(root===undefined||!z||z.masses.length||r.heads.some(q=>q.x===z.x&&q.y===z.y))continue
		const shaft=g.edges.filter(e=>edges.get(e.id).some(i=>s.lineIds.includes(i)))
		const reached=new Set([root])
		for(const v of reached)for(const e of at.get(v)||[])if(shaft.includes(e))reached.add(other(e,v))
		if(!reached.has(z.id)||!valid(shaft))continue
		const ids=flag.items?.flatMap(i=>r.unexplained.find(q=>q.kind===i.kind&&q.id===i.id)?.edges||[])||[]
		const arm=g.edges.filter(e=>ids.includes(e.id))
		if(!arm.length||!arm.some(e=>[e.a,e.b].includes(z.id))||!valid(arm))continue
		const through=only(m.through.filter(pair=>pair.some(id=>at.get(root).some(e=>e.id===id))&&
			pair.some(id=>edges.get(id).some(i=>rows.has(i)))))
		if(!through)continue
		const ports=m.nodes.flatMap(v=>(at.get(v)||[]).filter(e=>!through.includes(e.id)&&!shaft.includes(e)).map(e=>({e,v})))
		const hook=only(ports.filter(({e,v})=>at.get(other(e,v)).length===1&&!g.nodes[other(e,v)].masses.length&&
			edges.get(e.id).length===1&&edges.get(e.id).every(i=>!claimed.has(i)&&!rows.has(i))))
		if(!hook||!valid([hook.e]))continue
		const end=other(hook.e,hook.v)
		for(const b of r.beams){
			const contact=only(ports.filter(({e})=>edges.get(e.id).some(i=>b.lineIds.includes(i))))
			if(!contact||b.stems.length<2||!only(r.beamGroups.filter(q=>q.join()===b.stems.join())))continue
			const group=b.stems.map(i=>r.stems.find(t=>t.id===i))
			if(!group.every(t=>t?.staff===s.staff&&t.freePoint&&t.beams.includes(b.id)))continue
			const path=g.edges.filter(e=>edges.get(e.id).some(i=>b.lineIds.includes(i)))
			if(!valid(path))continue
			const vertices=new Set(path.flatMap(e=>[e.a,e.b]))
			if(!group.every(t=>[...vertices].some(v=>xy(g.nodes[v]).join()===t.freePoint.join())))continue
			const u=U(s.headPoint),back=U(xy(g.nodes[end]))-u
			if(!group.every(t=>(U(t.freePoint)-u)*back>0))continue
			const index=(U(group.at(-1).freePoint)-U(group[0].freePoint))*back>0?0:group.length
			out.push({stem:s.id,head:h.id,beam:b.id,index,root,tip:z.id,x:z.x,y:z.y,mass:m.id,
				hook:edges.get(hook.e.id)[0],start:hook.v,end,edges:[...shaft,...arm,...path,hook.e].map(e=>e.id)})
		}
	}
	return out.filter(p=>!out.some(q=>p!==q&&(p.stem===q.stem||p.beam===q.beam||p.hook===q.hook)))
}
function apply(input,p){
	const {res,relations:r}=input
	require('./pen-beam-interior').apply(input,p,'pen-beam-return')
	const s=r.stems.find(t=>t.id===p.stem),id=1+Math.max(...r.beams.map(b=>b.id))
	const a=res.graph.nodes[p.start],b=res.graph.nodes[p.end]
	r.beams.push({id,lineId:p.hook,lineIds:[p.hook],x1:a.x,y1:a.y,x2:b.x,y2:b.y,stems:[s.id],hypothesis:true,open:true})
	r.links.beamStem.push({beamId:id,stemId:s.id,contact:'mass',hypothesis:true})
	s.beams.push(id)
	s.beamCount=2
	s.alternatives.push({source:'punte-deschisă',beamCount:1})
}
module.exports={candidates,apply}
