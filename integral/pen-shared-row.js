'use strict'
const {primitives}=require('./pen-motifs')
const {supported}=require('./anchor-cycle')

// A free connector enters a staff run before the other shaft.
// Retain the shared edge and expose the alternative reading explicitly.
function sharedRow(res,staff,im,result){
	const {notes,pairs,flags}=result
	const rows=new Set(staff.flatMap(t=>t.rows.flatMap(r=>r.lineIds)))
	const {at,edges}=primitives(res)
	const nodes=new Map(res.graph.nodes.map(n=>[n.id,n]))
	const other=(e,v)=>e.a+e.b-v
	const used=new Set([...pairs.flatMap(p=>p.notes),...flags.map(f=>f.note)])
	const tips=new Map()
	for(const [i,n] of notes.entries()){
		if(n.type!=='mass'||used.has(i))continue
		if(!tips.has(n.tip))tips.set(n.tip,[])
		tips.get(n.tip).push(i)
	}
	const options=[]
	for(const [tip,ids] of tips){
		if(ids.length!==1||at.get(tip).length!==2)continue
		const [i]=ids,n=notes[i]
		const free=at.get(tip).find(e=>!n.edges.includes(e.id))
		if(!free||!edges.get(free.id).some(id=>!rows.has(id)&&id!==n.line))continue
		const v=other(free,tip)
		if(at.get(v).length!==2||nodes.get(v).masses.length)continue
		const row=at.get(v).find(e=>e!==free)
		if(!row)continue
		const w=other(row,v),peer=tips.get(w)
		if(peer?.length!==1||at.get(w).length!==4)continue
		const [j]=peer,q=notes[j]
		if(n.head===q.head||n.line===q.line||q.edges.some(k=>n.edges.includes(k)||k===row.id||k===free.id))continue
		const across=at.get(w).filter(e=>e!==row&&!q.edges.includes(e.id))
		if(across.length!==2||!edges.get(row.id).some(id=>rows.has(id)&&across.every(e=>edges.get(e.id).includes(id))))continue
		if(supported([free,row],res.graph.nodes,im))options.push({notes:[i,j],edges:[free.id,row.id],sharedRow:row.id})
	}
	return options.filter(p=>!options.some(q=>p!==q&&q.notes.some(i=>p.notes.includes(i))))
}
module.exports={sharedRow}
