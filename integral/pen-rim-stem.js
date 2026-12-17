'use strict'
const {supported}=require('./anchor-cycle')
const {enclosed}=require('./fill-ink')
const {retire}=require('./pen-competing')
function candidates({res,relations:r},im){
	const g=res.graph,nodes=new Map(),out=[]
	for(const n of g.nodes){
		const key=[n.x,n.y].join()
		nodes.set(key,nodes.has(key)?null:n)
	}
	for(const s of r.stems){
		if(s.heads.length!==1||s.beams.length||s.beamCount||s.alternatives?.length)continue
		const h=r.heads.find(q=>q.id===s.heads[0])
		if(!h?.hollow||h.stems.length!==1||h.stems[0]!==s.id||h.staff!==s.staff||h.alternatives?.length)continue
		if(r.signals.some(t=>t.stems?.includes(s.id)||t.heads?.includes(h.id)))continue
		if(r.beams.some(t=>t.stems.includes(s.id))||r.beamGroups.some(t=>t.includes(s.id)))continue
		const touches=t=>t.headId===h.id||t.stemId===s.id
		const links=r.links.headStem.filter(touches)
		if(links.length!==1||links[0].headId!==h.id||links[0].stemId!==s.id)continue
		if(Object.entries(r.links).some(([k,a])=>k!=='headStem'&&Array.isArray(a)&&a.some(touches)))continue
		const ends=[[s.x1,s.y1],[s.x2,s.y2]].map(pt=>nodes.get(pt.join()))
		if(!ends.every(Boolean)||ends[0]===ends[1])continue
		const staff=r.staves.find(t=>t.id===s.staff)
		for(const [k,n] of ends.entries()){
			if(n.degree!==2||n.masses.length)continue
			const other=ends[1-k]
			const edges=g.edges.filter(e=>e.a===n.id||e.b===n.id)
			const direct=edges.filter(e=>[e.a,e.b].includes(other.id))
			if(edges.length!==2||direct.length!==1||!direct[0].lineIds.some(i=>s.lineIds.includes(i)))continue
			const rows=other.through.filter(pair=>pair.length===2&&!pair.includes(direct[0].id)&&
				staff?.rows.some(row=>row.lineIds.some(i=>pair.every(j=>g.edges[j].lineIds.includes(i)))))
			if(rows.length!==1)continue
			const faces=g.faces.filter(f=>edges.every(e=>f.boundary.edges.includes(e.id))&&
				f.runs.some(([y,l,z])=>Math.round(h.y)===y&&l<=Math.round(h.x)&&Math.round(h.x)<=z)&&enclosed(f,im))
			if(faces.length!==1)continue
			const face=faces[0],ids=[...new Set([...face.boundary.edges,...rows[0]])]
			if(!supported(ids.map(i=>g.edges[i]),g.nodes,im))continue
			out.push({head:h.id,stem:s.id,staff:s.staff,face:face.id,edges:ids,rim:n.id,crossing:other.id,row:rows[0]})
		}
	}
	return out.filter(p=>!out.some(q=>p!==q&&(p.face===q.face||p.stem===q.stem)))
}
function apply({relations:r},p){
	const h=r.heads.find(t=>t.id===p.head)
	const prior=retire(r,{stems:[p.stem],heads:[]})
	prior.heads=[structuredClone(h)]
	Object.assign(h,{stems:[],staves:[p.staff],duration:null,source:'pen-rim-stem',hypothesis:true})
	r.signals.push({source:h.source,kind:'contur-ambiguu',heads:[p.head],stems:[],staves:h.staves,
		proof:p,prior,hypothesis:true,readings:['contur fără tijă','contur cu tijă']})
}
module.exports={candidates,apply}
