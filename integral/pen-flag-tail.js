'use strict'
const {primitives}=require('./pen-motifs')
const {supported}=require('./anchor-cycle')
const only=a=>a.length===1?a[0]:undefined
function candidates({res,relations:r},im){
	const g=res.graph,{at,edges}=primitives(res),out=[]
	const reserved=new Set([...r.staves.flatMap(t=>t.rows),...r.beams,...r.stems,...r.barlines].flatMap(t=>t.lineIds))
	const used=new Set(r.signals.flatMap(t=>(t.items||[]).filter(i=>i.kind==='trăsătură').map(i=>i.id)))
	for(const u of r.unexplained){
		if(u.kind!=='trăsătură'||used.has(u.id)||u.class||u.assignedStem!=null)continue
		const c=only(u.stemContacts||[])
		if(c?.at!=='liber'||only(u.touches.stems)!==c.stem||u.touches.heads.length||u.touches.beams.length||u.touches.barlines.length)continue
		const s=r.stems.find(s=>s.id===c.stem)
		if(!s?.freePoint||s.beams.length||s.heads.length!==1||r.signals.some(t=>t.kind==='steag-ambiguu'&&t.stems.includes(s.id)))continue
		const v=only(g.nodes.filter(n=>n.x===s.freePoint[0]&&n.y===s.freePoint[1]))
		if(!v||!s.headPoint)continue
		if(r.unexplained.some(t=>t.kind===u.kind&&u.touches.strokes.includes(t.id)&&t.touches.stems.some(id=>id!==s.id)))continue
		const head=only(g.nodes.filter(n=>n.x===s.headPoint[0]&&n.y===s.headPoint[1]))
		if(head?.degree!==1)continue
		const shaft=only(at.get(v.id).filter(e=>edges.get(e.id).some(k=>s.lineIds.includes(k))))
		let e=only(at.get(v.id).filter(e=>u.edges.includes(e.id)))
		if(!shaft||!e||e===shaft)continue
		const trunk=[],seen=new Set([v.id])
		let node=v,arm=shaft
		while(arm&&node!==head){
			node=g.nodes[arm.a+arm.b-node.id]
			if(seen.has(node.id))break
			seen.add(node.id)
			trunk.push(arm)
			const pair=only(node.through.filter(p=>p.includes(arm.id)))
			arm=only(at.get(node.id).filter(q=>q!==arm&&edges.get(q.id).some(k=>s.lineIds.includes(k))&&
				(pair?pair.includes(q.id):node.degree===2)))
		}
		if(node!==head)continue
		const path=[]
		let j=v.id
		while(e&&u.edges.includes(e.id)&&edges.get(e.id).length&&!edges.get(e.id).some(k=>reserved.has(k))){
			j=e.a+e.b-j
			if(seen.has(j))break
			seen.add(j)
			path.push(e)
			const pair=only(g.nodes[j].through.filter(p=>p.includes(e.id)))
			e=only(at.get(j).filter(q=>q!==e&&(pair?pair.includes(q.id):g.nodes[j].degree===2)))
		}
		if(path.length!==u.edges.length||g.nodes[j].degree!==1||!supported([...trunk,...path],g.nodes,im))continue
		out.push({stem:s.id,head:s.heads[0],tip:v.id,end:j,edges:[...trunk.reverse(),...path].map(e=>e.id),items:[{kind:u.kind,id:u.id}]})
	}
	return out.filter(p=>!out.some(q=>p!==q&&p.stem===q.stem))
}
function apply({relations:r},p){
	const h=r.heads.find(h=>h.id===p.head)
	r.signals.push({kind:'steag-ambiguu',stems:[p.stem],heads:[p.head],flags:1,items:p.items,
		source:'pen-flag-tail',proof:p,readings:['fără steag','1 steag'],hypothesis:true,...(Object.hasOwn(h,'duration')?{priorDuration:h.duration}:{})})
	h.duration=null
	h.hypothesis=true
}
module.exports={candidates,apply}
