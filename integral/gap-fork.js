'use strict'
const {evidence}=require('./beam-lanes')
const other=(e,v)=>e.a===v?e.b:e.a
const ids=a=>a.map(e=>e.id).sort((a,b)=>a-b)

// A detached interpretation competes with a terminal branch at the
// shaft end. The through stroke has a free end beyond each junction.
function forks(ctx,im){
	const {g,r,free}=ctx
	const {valid,incident,ink}=evidence(ctx,im),out=[]
	for(const t of r.signals){
		if(t.kind!=='cap-prin-gol'||t.stems.length!==1||t.heads.length!==1)continue
		const [head]=t.heads,[stem]=t.stems,s=r.stems.find(q=>q.id===stem)
		if(!s?.headPoint||!s.beams.length||s.heads.length!==1||s.heads[0]!==head)continue
		const h=r.heads.find(q=>q.id===head)
		if(h?.stems.length!==1||h.stems[0]!==stem||r.links.accidentalHead.some(q=>q.headId===head))continue
		const links=r.links.headStem.filter(q=>q.headId===head||q.stemId===stem)
		if(links.length!==1||links[0].headId!==head||links[0].stemId!==stem)continue
		if(r.stems.some(q=>q!==s&&q.heads.includes(head)))continue
		const shaft=new Set(s.lineIds.flatMap(ink))
		const nodes=g.nodes.filter(n=>n.x===s.headPoint[0]&&n.y===s.headPoint[1])
		if(nodes.length!==1)continue
		const root=nodes[0].id,at=incident[root]
		if(at.length!==3||at.filter(e=>shaft.has(e)).length!==1)continue
		const sides=at.filter(e=>!shaft.has(e)),bridge=sides.find(e=>incident[other(e,root)].length===3)
		if(!bridge)continue
		const side=sides.find(e=>e!==bridge),w=other(bridge,root)
		if(incident[other(side,root)].length!==1)continue
		const arms=incident[w].filter(e=>e!==bridge)
		if(arms.length!==2||arms.some(e=>incident[other(e,w)].length!==1))continue
		const es=[side,bridge,...arms]
		if(es.some(e=>[e.a,e.b].some(v=>g.nodes[v].masses.length))||!valid([...es,...shaft]))continue
		const through=side.lineIds.filter(i=>free(i)&&ink(i).length===3&&ink(i).includes(side)&&ink(i).includes(bridge)&&arms.filter(e=>ink(i).includes(e)).length===1)
		if(through.length!==1)continue
		const [line]=through,arm=arms.find(e=>!ink(line).includes(e))
		const branches=arm.lineIds.filter(i=>free(i)&&ink(i).length===1&&ink(i)[0]===arm)
		if(branches.length!==1)continue
		const lines=[line,...branches],body=ids([arm]),all=ids(es)
		if(r.symbols.some(q=>q.lineIds?.some(i=>lines.includes(i))||q.edges?.some(i=>all.includes(i))))continue
		const records=r.unexplained.filter(u=>u.kind==='trăsătură'&&u.edges?.some(i=>all.includes(i)))
		if(!records.some(u=>u.class==='linie-suplimentară'&&u.ledgerHeads?.includes(head)&&ink(line).every(e=>u.edges.includes(e.id))))continue
		if(records.some(u=>(u.class&&(u.class!=='linie-suplimentară'||u.edges.includes(arm.id)))||r.signals.some(q=>q.items?.some(m=>m.id===u.id&&m.kind===u.kind))))continue
		out.push({stem,head,root,branch:w,lines,body,support:ids(ink(line)),shaft:ids([...shaft]),records:ids(records)})
	}
	return out.filter(p=>!out.some(q=>p!==q&&(p.head===q.head||p.lines.some(i=>q.lines.includes(i))))).sort((a,b)=>a.stem-b.stem)
}
module.exports={forks}
