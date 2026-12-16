'use strict'
const {span}=require('./bridge-path')
const {supported}=require('./anchor-cycle')
const {primitives}=require('./pen-motifs')
const only=a=>a.length===1?a[0]:undefined
function candidates({res,relations:r},im){
	const g=res.graph,out=[]
	const used=new Set(r.signals.flatMap(t=>(t.items||[]).filter(i=>i.kind==='trăsătură').map(i=>i.id)))
	const strokes=r.unexplained.filter(t=>t.kind==='trăsătură'&&t.edges?.length&&!t.class&&t.assignedStem==null&&
		!used.has(t.id)&&t.touches.masses.length===1&&t.touches.rows.length&&!t.touches.stems.length&&
		!t.touches.heads.length&&!t.touches.beams.length&&!t.touches.barlines.length)
	let index
	function trace(t,m,staff){
		const es=t.edges.map(i=>g.edges[i])
		const vs=[...new Set(es.flatMap(e=>[e.a,e.b]))]
		const tips=vs.filter(v=>es.filter(e=>e.a===v||e.b===v).length===1)
		if(tips.length!==2)return
		const end=only(tips.filter(v=>m.nodes.includes(v)))
		if(end===undefined)return
		const p=span(es,tips)
		if(!p||p.route.length!==es.length||!supported(es,g.nodes,im))return
		if(p.vertices[0]===end)p.vertices.reverse()
		index??=primitives(res)
		const rows=[]
		for(const v of p.vertices){
			const arms=index.at.get(v).filter(e=>!es.includes(e))
			const hits=staff.rows.flatMap((row,i)=>arms.some(e=>index.edges.get(e.id).some(k=>row.lineIds.includes(k)))?[i]:[])
			if(hits.length>1)return
			if(hits.length&&rows.at(-1)!==hits[0])rows.push(hits[0])
		}
		if(!rows.length||rows.length!==t.touches.rows.length||!rows.every(i=>t.touches.rows.some(([s,j])=>s===staff.id&&i===j)))return
		return {stroke:t.id,edges:t.edges,sites:p.vertices,rows}
	}
	for(const s of r.stems){
		if(s.freePoint||s.headPoint||s.heads.length!==1||s.beams.length||s.beamCount||!s.lineIds.length)continue
		const h=r.heads.find(q=>q.id===s.heads[0]),staff=r.staves.find(t=>t.id===s.staff)
		if(!staff||!h||only(h.stems)!==s.id||h.staff!==s.staff)continue
		const link=only(r.links.headStem.filter(l=>l.stemId===s.id||l.headId===h.id))
		if(link?.headId!==h.id||link.stemId!==s.id)continue
		if(r.signals.some(t=>t.kind==='steag-ambiguu'&&t.stems.includes(s.id)))continue
		const trunk=only(strokes.filter(t=>only(t.staves)===staff.id&&s.lineIds.every(k=>t.lineIds.includes(k))))
		if(!trunk)continue
		const m=g.masses.find(q=>q.id===trunk.touches.masses[0])
		if(!m||!m.runs.length||!m.runs.every(([y,a,b])=>{
			for(let x=a;x<=b;x++)if(!im.v[y*im.width+x])return false
			return true
		}))continue
		const shaft=trace(trunk,m,staff)
		if(!shaft||![1,-1].some(d=>shaft.rows.every((v,i)=>!i||d*(v-shaft.rows[i-1])>0)))continue
		const V=q=>q.x*r.frame.n[0]+q.y*r.frame.n[1]
		const start=V(g.nodes[shaft.sites[0]]),finish=V(g.nodes[shaft.sites.at(-1)])
		if(!((V(h)-start)*(finish-start)<0))continue
		for(const t of strokes){
			if(t===trunk||only(t.staves)!==staff.id||t.touches.masses[0]!==m.id)continue
			if(r.stems.some(z=>z.lineIds.some(k=>t.lineIds.includes(k))))continue
			if(r.symbols.some(q=>q.edges?.some(i=>t.edges.includes(i))))continue
			const arm=trace(t,m,staff)
			if(!arm||arm.sites.some(i=>shaft.sites.includes(i))||arm.rows.length>=shaft.rows.length)continue
			if(!arm.rows.every((i,j)=>i===shaft.rows[shaft.rows.length-arm.rows.length+j]))continue
			out.push({stem:s.id,head:h.id,mass:m.id,shaft,arm,items:[{kind:t.kind,id:t.id}]})
		}
	}
	return out.filter(p=>!out.some(q=>q!==p&&(p.stem===q.stem||p.mass===q.mass||p.arm.edges.some(i=>q.arm.edges.includes(i)))))
}
function apply(input,p){
	require('./pen-flag-return').apply(input,p)
	input.relations.signals.at(-1).source='pen-flag-shared-end'
}
module.exports={candidates,apply}
