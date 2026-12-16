'use strict'
const {supported}=require('./anchor-cycle')
function candidates({res,relations:r},m,im){
	const g=res.graph,byEdge=new Map(g.edges.map(e=>[e.id,e]))
	const rows=new Set(r.staves.flatMap(t=>t.rows.flatMap(row=>row.lineIds)))
	const claimed=new Set([...r.beams,...r.stems,...r.barlines,...r.symbols].flatMap(o=>o.lineIds||[]))
	const results=[]
	for(const f of m.flags){
		const n=m.notes[f.note]
		if(n.type!=='mass')continue
		const owners=r.stems.filter(s=>s.lineIds.includes(n.line))
		if(owners.length!==1)continue
		const [s]=owners,a=g.nodes[n.tip]
		if(!s.freePoint||a.x!==s.freePoint[0]||a.y!==s.freePoint[1]||s.beams.length||s.heads.length!==1)continue
		const h=r.heads.find(h=>h.id===s.heads[0])
		if(!h||h.hollow!==false||h.x!==n.x||h.y!==n.y||h.stems.length!==1)continue
		if(r.signals.some(t=>t.kind==='steag-ambiguu'&&t.stems.includes(s.id)))continue
		const path=f.edges.map(i=>byEdge.get(i))
		if(!supported(path,g.nodes,im))continue
		const cross=a.through.some(pair=>pair.every(i=>byEdge.get(i).lineIds.some(j=>rows.has(j)))&&
			byEdge.get(pair[0]).lineIds.some(j=>rows.has(j)&&byEdge.get(pair[1]).lineIds.includes(j)))
		if(!cross||!path.some(e=>e.lineIds.length&&e.lineIds.every(j=>!rows.has(j)&&!claimed.has(j))))continue
		const parts=r.unexplained.filter(u=>u.kind==='trăsătură'&&u.edges?.some(i=>f.edges.includes(i)))
		if(!parts.length||parts.some(u=>u.edges.some(i=>!f.edges.includes(i))||u.touches.heads.length||
			u.touches.stems.some(i=>i!==s.id)||u.touches.beams.length||u.touches.barlines.length))continue
		results.push({stem:s.id,head:h.id,tip:n.tip,edges:f.edges,items:parts.map(({kind,id})=>({kind,id}))})
	}
	return results.filter(p=>!results.some(q=>p!==q&&(p.stem===q.stem||p.edges.some(i=>q.edges.includes(i)))))
}
function attach(r,p){
	const h=r.heads.find(h=>h.id===p.head)
	r.signals.push({kind:'steag-ambiguu',stems:[p.stem],heads:[p.head],flags:1,items:p.items,
		source:'pen-transfer',proof:p,readings:['fără steag','1 steag'],hypothesis:true,priorDuration:h.duration,
		note:'Ramură liberă la intersecția cu portativul. Durata rămâne deschisă.'})
	h.duration=null
	h.hypothesis=true
}
module.exports={candidates,attach}
