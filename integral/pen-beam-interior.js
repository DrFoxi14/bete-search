'use strict'
const {primitives}=require('./pen-motifs')
const {supported}=require('./anchor-cycle')
const only=a=>a.length===1?a[0]:undefined
const other=(e,v)=>e.a+e.b-v
const xy=n=>[n.x,n.y]
function candidates({res,relations:r},im){
	const g=res.graph,{at,edges}=primitives(res),out=[]
	const U=p=>p[0]*r.frame.d[0]+p[1]*r.frame.d[1]
	const nodes=new Map()
	for(const v of g.nodes){
		const k=xy(v).join()
		if(!nodes.has(k))nodes.set(k,[])
		nodes.get(k).push(v)
	}
	const reserved=new Set(r.symbols.flatMap(t=>t.edges||[]))
	for(const s of r.stems){
		if(!s.freePoint||!s.headPoint||s.beams.length||s.beamCount||s.alternatives?.some(t=>t.source!=='steag'))continue
		const h=r.heads.find(q=>q.id===only(s.heads)),st=r.staves.find(q=>q.id===s.staff)
		if(!st||!h||h.staff!==s.staff||only(h.stems)!==s.id)continue
		const link=only(r.links.headStem.filter(t=>t.headId===h.id||t.stemId===s.id))
		if(link?.headId!==h.id||link.stemId!==s.id||r.links.accidentalHead.some(t=>t.headId===h.id)||r.symbols.some(t=>t.heads?.includes(h.id)))continue
		const flag=only(r.signals.filter(t=>t.stems?.includes(s.id)||t.heads?.includes(h.id)))
		if(flag?.kind!=='steag-ambiguu'||only(flag.stems)!==s.id||only(flag.heads)!==h.id)continue
		const a=only(nodes.get(s.headPoint.join())||[]),z=only(nodes.get(s.freePoint.join())||[])
		if(!a||!z||a===z||a.masses.length||z.masses.length)continue
		const shaft=g.edges.filter(e=>(!s.inkPath?.edges||s.inkPath.edges.includes(e.id))&&edges.get(e.id).some(i=>s.lineIds.includes(i)))
		const reached=new Set([a.id])
		for(const v of reached)for(const e of at.get(v)||[])if(shaft.includes(e))reached.add(other(e,v))
		if(!reached.has(z.id)||!supported(shaft,g.nodes,im))continue
		const rows=new Set(st.rows.flatMap(q=>q.lineIds))
		const fragments=flag.items?.flatMap(i=>r.unexplained.find(q=>q.kind===i.kind&&q.id===i.id)?.edges||[])||[]
		const fork=(at.get(z.id)||[]).filter(e=>fragments.includes(e.id)&&!shaft.includes(e))
		if(fork.length<2||new Set(fork.map(e=>other(e,z.id))).size!==fork.length||!supported(fork,g.nodes,im))continue
		const body=only(edges.get(fork[0].id).filter(i=>!rows.has(i)&&fork.every(e=>edges.get(e.id).includes(i))))
		if(body===undefined||r.beams.some(b=>b.lineIds.includes(body))||r.stems.some(q=>q.lineIds.includes(body)))continue
		const paths=a.through.map(ids=>at.get(a.id).filter(e=>ids.includes(e.id))).filter(es=>es.length===2&&es.every(e=>!shaft.includes(e)))
		for(const b of r.beams){
			if(b.stems.length<2||b.stems.includes(s.id))continue
			const group=only(r.beamGroups.filter(q=>q.length===b.stems.length&&q.every((i,j)=>i===b.stems[j])))
			if(!group)continue
			const anchors=group.map(i=>r.stems.find(t=>t.id===i))
			if(!anchors.every(t=>t?.staff===s.staff&&t.freePoint&&t.beams.includes(b.id)))continue
			const j=anchors.findIndex((t,i)=>i&&(U(t.freePoint)-U(s.headPoint))*(U(anchors[i-1].freePoint)-U(s.headPoint))<0)
			if(j<1)continue
			const beam=only(paths.filter(es=>b.lineIds.some(i=>es.every(e=>edges.get(e.id).includes(i)))))
			const row=only(paths.filter(es=>es.every(e=>edges.get(e.id).some(i=>rows.has(i)))))
			if(!beam||!row||beam.some(e=>row.includes(e))||!supported([...beam,...row],g.nodes,im))continue
			const ends=beam.map(e=>other(e,a.id))
			if(ends[0]===ends[1]||!row.every(e=>ends.includes(other(e,a.id)))||new Set(row.map(e=>other(e,a.id))).size!==2)continue
			if(!anchors.slice(j-1,j+1).some(t=>ends.some(i=>xy(g.nodes[i]).join()===t.freePoint.join())))continue
			const proof=[...beam,...row,...shaft,...fork]
			if(proof.some(e=>reserved.has(e.id))||r.heads.some(q=>q.x===z.x&&q.y===z.y))continue
			out.push({stem:s.id,head:h.id,beam:b.id,index:j,x:z.x,y:z.y,root:a.id,tip:z.id,edges:proof.map(e=>e.id)})
		}
	}
	return out.filter(p=>!out.some(q=>p!==q&&(p.stem===q.stem||p.beam===q.beam||p.tip===q.tip)))
}
function reverse(r,p,source){
	const s=r.stems.find(t=>t.id===p.stem),h=r.heads.find(t=>t.id===p.head),b=r.beams.find(t=>t.id===p.beam)
	const link=r.links.headStem.find(t=>t.headId===h.id)
	const signals=r.signals.filter(t=>t.heads?.includes(h.id)||t.stems?.includes(s.id))
	const prior=structuredClone({stem:s,head:h,link,signals,...(b?{beam:b}:{})})
	r.signals=r.signals.filter(t=>!signals.includes(t))
	r.heads[r.heads.indexOf(h)]={id:h.id,x:p.x,y:p.y,staff:s.staff,stems:[s.id],
		size:[0,0],hypothesis:true,duration:null,alternatives:[{fill:'unresolved'}]}
	r.links.headStem[r.links.headStem.indexOf(link)]={headId:h.id,stemId:s.id,hypothesis:true,contact:'branch'}
	;[s.headPoint,s.freePoint]=[s.freePoint,s.headPoint]
	delete s.dir
	s.hypothesis=true
	s.alternatives=[]
	r.signals.push({kind:'ancoră-ambiguă',source,stems:[s.id],heads:[h.id],
		proof:p,prior,hypothesis:true})
	return {s,b}
}
function apply({relations:r},p,source='pen-beam-interior'){
	const {s,b}=reverse(r,p,source)
	const group=r.beamGroups.find(q=>q.length===b.stems.length&&q.every((i,j)=>i===b.stems[j]))
	s.alternatives=[{source:'punte-deschisă',beamCount:0}]
	s.beams=[b.id]
	s.beamCount=1
	b.stems=[...b.stems]
	b.stems.splice(p.index,0,s.id)
	r.beamGroups[r.beamGroups.indexOf(group)]=[...b.stems]
	r.links.beamStem.push({beamId:b.id,stemId:s.id,contact:'joint',hypothesis:true})
}
module.exports={candidates,apply,reverse}
