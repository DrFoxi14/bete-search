'use strict'
const {pixels}=require('./gap-mass')
const {primitives}=require('./pen-motifs')
const only=a=>a.length===1?a[0]:undefined
function candidates({res,relations:r},im){
	const g=res.graph,{at,edges}=primitives(res),out=[]
	const dot=([a,b],p)=>a*p.x+b*p.y
	const u=p=>dot(r.frame.d,p),v=p=>dot(r.frame.n,p)
	const used=new Set(r.signals.flatMap(t=>(t.items||[]).filter(i=>i.kind==='masă').map(i=>i.id)))
	for(const s of r.stems){
		const h=r.heads.find(q=>q.id===only(s.heads)),staff=r.staves.find(t=>t.id===s.staff)
		if(!h||!staff||only(h.stems)!==s.id||!s.headPoint||h.staff!==s.staff)continue
		const signals=r.signals.filter(t=>t.stems?.includes(s.id)||t.heads?.includes(h.id))
		if(!signals.some(t=>t.kind==='steag-ambiguu')||signals.some(t=>t.kind.startsWith('punct')))continue
		const tip={x:s.headPoint[0],y:s.headPoint[1]}
		const side=(row,p)=>Math.sign(v(p)-row.a-row.b*u(p))
		const row=only(staff.rows.filter(t=>side(t,tip)*side(t,h)<0))
		if(!row)continue
		for(const m of g.masses){
			if(m.nodes.length!==2||m.holes||used.has(m.id)||m.through.length!==1||side(row,m)!==side(row,tip))continue
			const ports=m.nodes.map(i=>only(at.get(i)||[]))
			if(!ports.every(e=>e&&m.through[0].includes(e.id)&&edges.get(e.id).some(id=>row.lineIds.includes(id))))continue
			if(ports[0]===ports[1]||!row.lineIds.some(id=>ports.every(e=>edges.get(e.id).includes(id))))continue
			const [a,b]=m.nodes.map(k=>u(g.nodes[k])).sort((x,y)=>x-y)
			if(!(Math.max(u(h),u(tip))<a&&a<u(m)&&u(m)<b))continue
			// The incoming row edge must cover the detached stem port.
			// A different contact in between breaks this adjacency.
			const i=m.nodes.findIndex(k=>u(g.nodes[k])===a)
			const prev=g.nodes[ports[i].a+ports[i].b-m.nodes[i]]
			if(u(prev)>u(tip))continue
			if(r.heads.some(q=>q.staff===s.staff&&u(q)>u(h)&&u(q)<=b)||r.barlines.some(q=>q.staves.includes(s.staff)&&q.U>u(h)&&q.U<=b))continue
			if(!pixels(m).every(([x,y])=>im.v[y*im.width+x]))continue
			out.push({head:h.id,stem:s.id,id:m.id,x:m.x,y:m.y,ports:ports.map(e=>e.id)})
		}
	}
	return out.filter(p=>out.every(t=>t===p||t.stem!==p.stem&&t.id!==p.id))
}
function apply({relations:r},p){
	const h=r.heads.find(q=>q.id===p.head)
	r.signals.push({kind:'punct-ambiguu',source:'pen-row-dot',dots:1,items:[{kind:'masă',id:p.id}],heads:[p.head],
		stems:[p.stem],proof:p,priorDuration:h.duration,readings:['fără punct','1 punct'],hypothesis:true})
	h.duration=null
}
module.exports={candidates,apply}
