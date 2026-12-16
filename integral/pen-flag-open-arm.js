'use strict'
const {supported}=require('./anchor-cycle')
const {primitives}=require('./pen-motifs')
const only=a=>a.length===1?a[0]:undefined
const ends=e=>[e.a,e.b]
// A rejected common carrier does not consume independent terminal arms.
// Follow the unbranched path, regardless of how its edges were subdivided.
function candidates({res,relations:r},im){
	const open=r.signals.filter(t=>t.source==='pen-open'&&t.proof.reasons.includes('incomplete-branched-carrier'))
	if(!open.length)return []
	const g=res.graph,{at,edges}=primitives(res),out=[]
	const strokes=r.unexplained.filter(t=>t.kind==='trăsătură'&&t.edges?.length)
	const used=new Set(r.signals.flatMap(t=>(t.items||[]).filter(i=>i.kind==='trăsătură').map(i=>i.id)))
	for(const {proof:b} of open)for(const id of b.anchors){
		const s=r.stems.find(t=>t.id===id)
		if(!s?.freePoint||s.beams.length||s.beamCount||s.heads.length!==1)continue
		const h=r.heads.find(q=>q.id===s.heads[0])
		if(!h||only(h.stems)!==id||h.staff!==s.staff||h.hollow)continue
		const link=only(r.links.headStem.filter(t=>t.stemId===id||t.headId===h.id))
		if(link?.stemId!==id||link.headId!==h.id)continue
		if(r.signals.some(t=>t.kind==='steag-ambiguu'&&t.stems.includes(id)))continue
		const tip=only(b.tips.filter(i=>g.nodes[i].x===s.freePoint[0]&&g.nodes[i].y===s.freePoint[1]))
		if(tip===undefined||!b.edges.some(i=>ends(g.edges[i]).includes(tip)))continue
		const shaft=only(at.get(tip).filter(e=>edges.get(e.id).some(i=>s.lineIds.includes(i))))
		if(!shaft||b.edges.includes(shaft.id)||!supported([shaft],g.nodes,im))continue
		const start=only(at.get(tip).filter(e=>e!==shaft&&!b.edges.includes(e.id)))
		if(!start)continue
		const u=only(strokes.filter(t=>t.edges.includes(start.id)))
		if(!u||u.class||used.has(u.id)||u.assignedStem!=null||only(u.touches?.stems||[])!==id||
			u.touches.heads.length||u.touches.beams.length||u.touches.barlines.length||u.touches.rows.length)continue
		if(r.symbols.some(t=>t.edges?.some(i=>u.edges.includes(i))))continue
		const path=[],seen=new Set([tip])
		let v=tip,e=start
		while(e&&u.edges.includes(e.id)&&!b.edges.includes(e.id)){
			const next=e.a+e.b-v
			if(seen.has(next)||g.nodes[next].masses.length)break
			if(edges.get(e.id).some(i=>s.lineIds.includes(i)||b.edges.some(j=>edges.get(j).includes(i))))break
			path.push(e)
			seen.add(next)
			v=next
			e=only(at.get(v).filter(t=>t!==e))
		}
		if(path.length!==u.edges.length||at.get(v).length!==1||!supported(path,g.nodes,im))continue
		out.push({stem:id,head:h.id,tip,carrier:b.beam,shaft:shaft.id,arm:{edges:path.map(e=>e.id)},items:[{kind:u.kind,id:u.id}]})
	}
	return out.filter(p=>!out.some(q=>q!==p&&(p.stem===q.stem||p.tip===q.tip||q.arm.edges.some(i=>p.arm.edges.includes(i)))))
}
function apply(input,p){
	require('./pen-flag-return').apply(input,p)
	input.relations.signals.at(-1).source='pen-flag-open-arm'
}
module.exports={candidates,apply}
