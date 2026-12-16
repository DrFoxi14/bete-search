'use strict'
const {primitives}=require('./pen-motifs')
const {sampled}=require('./anchor-cycle')
const {continuous}=require('./beam-sets')
const {pixels}=require('./gap-mass')
const only=a=>a.length===1?a[0]:undefined
function candidates({res,relations:r},im){
	const g=res.graph,{at,edges}=primitives(res),out=[]
	const flags=r.signals.filter(t=>t.kind==='steag-ambiguu')
	for(const t of flags){
		if(t.flags<=1||!t.items?.length)continue
		const s=r.stems.find(q=>q.id===only(t.stems))
		if(!s?.freePoint||s.beams.length||s.beamCount||flags.some(q=>q!==t&&q.stems.includes(s.id)))continue
		const tip=only(g.nodes.filter(n=>n.x===s.freePoint[0]&&n.y===s.freePoint[1]))
		if(!tip)continue
		const m=g.masses[only(tip.masses)]
		if(!m||!t.items.some(i=>i.kind==='masă'&&i.id===m.id))continue
		const shaft=only(at.get(tip.id)||[])
		if(!shaft||!edges.get(shaft.id).some(k=>s.lineIds.includes(k)))continue
		const staff=r.staves.find(q=>q.id===s.staff)
		const strokes=t.items.filter(i=>i.kind==='trăsătură').map(i=>r.unexplained.find(u=>u.kind===i.kind&&u.id===i.id))
		if(!staff||!strokes.length||strokes.some(u=>!u?.edges.length)||t.items.some(i=>i.kind!=='trăsătură'&&(i.kind!=='masă'||i.id!==m.id)))continue
		const path=new Set(strokes.flatMap(u=>u.edges))
		const roots=m.nodes.filter(j=>at.get(j)?.length===1&&path.has(at.get(j)[0].id))
		if(roots.length!==1)continue
		const proof=[shaft],crossings=[]
		let j=roots[0]
		while(path.size){
			const e=only(at.get(j).filter(q=>path.has(q.id)))
			if(!e||edges.get(e.id).some(k=>staff.rows.some(row=>row.lineIds.includes(k))))break
			path.delete(e.id)
			proof.push(e)
			j=e.a+e.b-j
			if(!path.size)break
			const next=only(at.get(j).filter(q=>path.has(q.id)))
			if(!next)break
			const rest=at.get(j).filter(q=>q!==e&&q!==next)
			if(!rest.length)continue
			if(rest.length!==2||!g.nodes[j].through.some(pair=>rest.every(q=>pair.includes(q.id)))||
				!staff.rows.some(row=>rest.every(q=>edges.get(q.id).some(k=>row.lineIds.includes(k)))))break
			crossings.push(j)
		}
		if(path.size||!crossings.length||at.get(j).length!==1||g.nodes[j].masses.length)continue
		const patch={a:tip.id,b:tip.id,points:pixels(m)}
		if(!continuous([...proof.map(sampled),patch],g.nodes,im))continue
		out.push({stem:s.id,mass:m.id,crossings,edges:proof.map(e=>e.id),prior:t.flags})
	}
	return out
}
function apply({relations:r},p){
	const t=r.signals.find(q=>q.kind==='steag-ambiguu'&&q.stems.includes(p.stem))
	t.priorLevel=t.flags
	t.flags=1
	t.levelProof=p
	t.readings=['fără steag','1 steag',p.prior+' steaguri']
}
module.exports={candidates,apply}
