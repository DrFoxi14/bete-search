'use strict'
const {primitives}=require('./pen-motifs')
const {supported}=require('./anchor-cycle')
const only=a=>a.length===1?a[0]:undefined
function candidates({res,relations:r},im){
	const g=res.graph,{at,edges}=primitives(res)
	const rows=new Map()
	for(const t of r.staves)for(const [i,row] of t.rows.entries())for(const k of row.lineIds)rows.set(k,t.id+'/'+i)
	const seen=new Set(r.signals.flatMap(t=>(t.items||[]).filter(i=>i.kind==='trăsătură').map(i=>i.id)))
	const out=[]
	for(const u of r.unexplained){
		if(u.kind!=='trăsătură'||seen.has(u.id)||u.class||u.assignedStem!=null)continue
		const c=only(u.stemContacts||[])
		if(c?.at!=='liber'||only(u.touches.stems)!==c.stem||u.touches.heads.length||u.touches.beams.length||
			u.touches.barlines.length||u.touches.masses.length)continue
		const s=r.stems.find(s=>s.id===c.stem)
		if(!s?.freePoint||s.beams.length||s.heads.length!==1||r.signals.some(t=>t.kind==='steag-ambiguu'&&t.stems.includes(s.id)))continue
		const tip=only(g.nodes.filter(n=>n.x===s.freePoint[0]&&n.y===s.freePoint[1]))
		if(!tip||tip.degree!==4||tip.masses.length)continue
		const arms=at.get(tip.id)
		const pair=only(tip.through)
		if(!pair)continue
		const row=only(edges.get(pair[0]).filter(i=>rows.has(i)&&edges.get(pair[1]).includes(i)))
		if(row===undefined||!rows.get(row).startsWith(s.staff+'/'))continue
		const shaft=only(arms.filter(e=>!pair.includes(e.id)&&edges.get(e.id).some(i=>s.lineIds.includes(i))))
		if(!shaft)continue
		const first=only(arms.filter(e=>!pair.includes(e.id)&&e!==shaft))
		if(!first||!u.edges.includes(first.id))continue
		const path=u.edges.map(i=>g.edges[i])
		const line=only(edges.get(first.id).filter(k=>!rows.has(k)&&!s.lineIds.includes(k)&&path.every(e=>edges.get(e.id).includes(k))))
		if(line===undefined||!supported(path,g.nodes,im))continue
		const visited=new Set([tip.id]),walk=[],contacts=[]
		let v=tip.id,e=first
		while(e){
			v=e.a+e.b-v
			if(visited.has(v)||g.nodes[v].masses.length)break
			visited.add(v)
			walk.push(e.id)
			const other=at.get(v).filter(t=>!u.edges.includes(t.id))
			const common=only([...new Set(other.flatMap(t=>edges.get(t.id)))].filter(k=>rows.has(k)&&
				rows.get(k).startsWith(s.staff+'/')&&rows.get(k)!==rows.get(row)&&other.filter(t=>edges.get(t.id).includes(k)).length>=2))
			if(common!==undefined)contacts.push({node:v,row:common})
			e=only(at.get(v).filter(t=>t!==e&&u.edges.includes(t.id)))
		}
		if(walk.length!==path.length||!contacts.length)continue
		out.push({stem:s.id,head:s.heads[0],tip:tip.id,row,line,contacts,edges:walk,items:[{kind:u.kind,id:u.id}]})
	}
	return out.filter(p=>!out.some(q=>p!==q&&(p.stem===q.stem||p.edges.some(i=>q.edges.includes(i)))))
}
function apply({relations:r},p){
	const h=r.heads.find(h=>h.id===p.head)
	r.signals.push({kind:'steag-ambiguu',stems:[p.stem],heads:[p.head],flags:1,items:p.items,
		source:'pen-flag-return',proof:p,readings:['fără steag','1 steag'],hypothesis:true,...(Object.hasOwn(h,'duration')?{priorDuration:h.duration}:{})})
	h.duration=null
	h.hypothesis=true
}
module.exports={candidates,apply}
