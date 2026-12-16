'use strict'
const {primitives}=require('./pen-motifs')
const {supported}=require('./anchor-cycle')
const only=a=>a.length===1?a[0]:undefined
function candidates({res,relations:r},im){
	const g=res.graph,{at,edges}=primitives(res),out=[]
	const arms=n=>at.get(n.id)||[],other=(n,e)=>g.nodes[e.a+e.b-n.id]
	const leaf=n=>n.degree===1&&!n.masses.length
	const through=(n,e)=>only(arms(n).filter(q=>q!==e&&n.through.some(p=>p.includes(e.id)&&p.includes(q.id))))
	for(const [index,t] of r.signals.entries()){
		if(t.kind!=='steag-ambiguu'||t.flags!==1||t.priorLevel||t.items?.length!==1)continue
		const item=t.items[0]
		if(item.kind!=='trăsătură')continue
		const stroke=r.unexplained.find(q=>q.kind===item.kind&&q.id===item.id)
		const inner=g.edges[only(stroke?.edges||[])]
		const s=r.stems.find(s=>s.id===only(t.stems))
		if(!inner||!s?.freePoint||s.beams.length||s.beamCount||s.heads.length!==1||s.heads[0]!==only(t.heads))continue
		const st=r.staves.find(q=>q.id===s.staff)
		const tip=only(g.nodes.filter(n=>n.x===s.freePoint[0]&&n.y===s.freePoint[1]))
		if(!st||!tip||!leaf(tip))continue
		const tail=only(arms(tip)),base=other(tip,tail),shaft=through(base,tail)
		if(!shaft||base.masses.length||![shaft,tail].every(e=>edges.get(e.id).some(i=>s.lineIds.includes(i))))continue
		const root=other(base,shaft)
		if(root.masses.length||!arms(root).includes(inner)||!leaf(other(root,inner))||!through(root,shaft))continue
		const first=only(arms(base).filter(e=>e!==tail&&e!==shaft))
		if(!first)continue
		const corner=other(base,first),second=through(corner,first)
		if(!second||corner.masses.length)continue
		const cross=only(arms(corner).filter(e=>e!==first&&e!==second))
		if(!cross||other(corner,cross)!==root)continue
		const junction=other(corner,second),last=through(junction,second)
		if(!last||junction.masses.length||!leaf(other(junction,last)))continue
		const exit=only(arms(junction).filter(e=>e!==second&&e!==last))
		if(!exit||!st.rows.some(row=>[cross,exit].every(e=>edges.get(e.id).some(i=>row.lineIds.includes(i)))))continue
		const path=[tail,shaft,cross,inner,first,second,last]
		if(new Set(path).size!==path.length||!supported(path,g.nodes,im))continue
		if(r.symbols.some(q=>q.edges?.some(i=>path.some(e=>e.id===i))))continue
		const outer=[first.id,second.id,last.id]
		if(r.unexplained.some(q=>q.edges?.some(i=>outer.includes(i))))continue
		out.push({index,stem:s.id,head:s.heads[0],inner:inner.id,outer,edges:path.map(e=>e.id)})
	}
	return out.filter(p=>out.every(t=>p===t||!p.edges.some(i=>t.edges.includes(i))))
}
function apply({relations:r,res},p){
	const t=r.signals[p.index]
	if(t.flags!==1||only(t.stems)!==p.stem)throw Error('Stale flag hypothesis')
	const h=r.heads.find(q=>q.id===p.head)
	Object.assign(t,{flags:2,priorLevel:1,levelProof:p,priorDuration:h.duration,readings:['fără steag','1 steag','2 steaguri'],hypothesis:true})
	const source='pen-flag-triangle',id=Math.max(-1,...r.unexplained.map(q=>q.id))+1
	const lineIds=[...new Set(p.outer.flatMap(i=>res.graph.edges[i].lineIds))]
	r.unexplained.push({id,source,kind:'trăsătură',edges:p.outer,lineIds,staves:[h.staff]})
	r.signals.push({source,kind:'steag-ambiguu',flags:1,heads:[p.head],stems:[p.stem],proof:p,
		items:[{kind:'trăsătură',id}],readings:['fără steag','1 steag'],hypothesis:true})
	h.duration=null
}
module.exports={candidates,apply}
