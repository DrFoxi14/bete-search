'use strict'
const {primitives}=require('./pen-motifs')
const {pixels}=require('./gap-mass')
const dot=([a,b],p)=>a*p.x+b*p.y
function candidates({relations:r,res},im){
	const g=res.graph,{at,edges}=primitives(res),out=[]
	const along=p=>dot(r.frame.d,p)
	const side=(q,p)=>dot(r.frame.n,p)-q.a-q.b*along(p)
	for(const t of r.unexplained){
		if(t.kind!=='masă'||t.touches?.rows?.length!==1||['heads','stems','beams','barlines'].some(k=>t.touches[k]?.length))continue
		if(r.symbols.some(s=>s.masses?.includes(t.id))||r.signals.some(s=>s.items?.some(q=>q.kind===t.kind&&q.id===t.id)))continue
		const [staff,j]=t.touches.rows[0],st=r.staves.find(s=>s.id===staff)
		if(!st||j+1!==(st.rows.length-1)/2)continue
		const row=st.rows[j],m=g.masses[t.id]
		if(m.holes||!m.lobes.length)continue
		const es=[...new Set(m.nodes.flatMap(v=>at.get(v)||[]))]
		const exits=es.filter(e=>!m.nodes.includes(e.a)||!m.nodes.includes(e.b))
		if(exits.length!==2||!row.lineIds.some(k=>exits.every(e=>edges.get(e.id).includes(k))))continue
		const ports=exits.map(e=>g.nodes[m.nodes.includes(e.a)?e.a:e.b])
		if((along(ports[0])-along(m))*(along(ports[1])-along(m))>=0)continue
		if(!m.lobes.every(p=>side(st.rows[j+1],p)<0&&ports.every(q=>side(row,p)>side(row,q))))continue
		const inside=es.filter(e=>!exits.includes(e)&&!edges.get(e.id).some(k=>row.lineIds.includes(k)))
		if(!inside.length||inside.some(e=>r.symbols.some(q=>q.edges?.includes(e.id))))continue
		const ink=pixels(m)
		if(!ink.every(([x,y])=>im.v[y*im.width+x]))continue
		const positions=ink.map(([x,y])=>along({x,y}))
		const bars=r.barlines.filter(b=>b.staves.includes(staff)).sort((a,b)=>a.U-b.U)
		const left=bars.filter(b=>positions.every(x=>x>b.U)).at(-1),right=bars.find(b=>positions.every(x=>x<b.U))
		if(!left||!right||bars.indexOf(right)!==bars.indexOf(left)+1)continue
		out.push({staff,mass:m.id,ports:exits.map(e=>e.id),inside:inside.map(e=>e.id),bars:[left.id,right.id]})
	}
	return out
}
module.exports={candidates}
