'use strict'
const {pixels}=require('./gap-mass')
const {primitives}=require('./pen-motifs')
const {supported}=require('./anchor-cycle')
const only=a=>a.length===1?a[0]:undefined
const xy=n=>[n.x,n.y]
function candidates({res,relations:r},im){
	const g=res.graph,{at,edges}=primitives(res),out=[]
	const U=([x,y])=>x*r.frame.d[0]+y*r.frame.d[1]
	const V=([x,y])=>x*r.frame.n[0]+y*r.frame.n[1]
	const ink=([x,y])=>im.v[Math.round(y)*im.width+Math.round(x)]
	const used=new Set([...r.signals.flatMap(t=>(t.items||[]).filter(i=>i.kind==='masă').map(i=>i.id)),...r.symbols.flatMap(t=>t.masses||[])])
	const loose=g.masses.filter(q=>!used.has(q.id)&&!q.holes&&!q.nodes.length&&q.runs.length&&!r.heads.some(t=>t.x===q.x&&t.y===q.y))
	for(const st of r.staves){
		const side=p=>V(p)<st.rows[0].a+st.rows[0].b*U(p)?-1:V(p)>st.rows.at(-1).a+st.rows.at(-1).b*U(p)?1:0
		for(const h of r.heads.filter(h=>h.staff===st.id&&h.stems.length===1&&side(xy(h)))){
			const s=r.stems.find(s=>s.id===h.stems[0]),b=side(xy(h)),m=only(g.masses.filter(m=>m.x===h.x&&m.y===h.y))
			if(!s||s.staff!==st.id||only(s.heads)!==h.id||!m||!m.runs.length||m.nodes.length!==2||m.through.length!==1)continue
			if(r.signals.some(t=>t.kind.startsWith('punct')&&(t.stems?.includes(s.id)||t.heads?.includes(h.id))))continue
			const ports=m.nodes.map(i=>only(at.get(i)||[]))
			if(ports[0]===ports[1]||!ports.every(e=>e&&m.through[0].includes(e.id)&&supported([e],g.nodes,im)))continue
			const carrier=only(edges.get(ports[0].id).filter(i=>edges.get(ports[1].id).includes(i)&&
				!s.lineIds.includes(i)&&!st.rows.some(row=>row.lineIds.includes(i))))
			if(carrier===undefined)continue
			const ends=ports.map((e,j)=>e.a+e.b-m.nodes[j])
			if(!ends.every(i=>at.get(i).length===1))continue
			const us=ends.map(i=>U(xy(g.nodes[i])))
			if(!(Math.min(...us)<U(xy(h))&&U(xy(h))<Math.max(...us)))continue
			const body=pixels(m)
			if(!body.every(ink))continue
			const right=Math.max(...body.map(U),...us),vs=body.map(V),loV=Math.min(...vs),hiV=Math.max(...vs)
			const hi=Math.min(...[...r.heads.filter(q=>q.staff===st.id).map(q=>U(xy(q))),...r.barlines.filter(q=>q.staves.includes(st.id)).map(q=>q.U)].filter(u=>u>U(xy(h))))
			if(!Number.isFinite(hi)||right>=hi)continue
			const mark=only(loose.filter(q=>U(xy(q))>right&&U(xy(q))<hi&&pixels(q).every(p=>side(p)===b&&U(p)>right&&U(p)<hi)&&
				pixels(q).some(p=>loV<=V(p)&&V(p)<=hiV)))
			if(!mark||!pixels(mark).every(ink))continue
			out.push({head:h.id,stem:s.id,id:mark.id,staff:st.id,mass:m.id,carrier,ports:ports.map(e=>e.id)})
		}
	}
	return out.filter(p=>!out.some(q=>p!==q&&(p.id===q.id||p.stem===q.stem)))
}
function apply({relations:r},p){
	const h=r.heads.find(q=>q.id===p.head)
	r.signals.push({kind:'punct-ambiguu',source:'pen-dot-exterior',dots:1,items:[{kind:'masă',id:p.id}],heads:[p.head],
		stems:[p.stem],proof:p,priorDuration:h.duration,readings:['fără punct','1 punct'],hypothesis:true})
	h.duration=null
}
module.exports={candidates,apply}
