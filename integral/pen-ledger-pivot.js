'use strict'
const {primitives}=require('./pen-motifs')
const {supported}=require('./anchor-cycle')
const {pixels}=require('./gap-mass')
const only=a=>a.length===1?a[0]:undefined
const xy=n=>[n.x,n.y]
function candidates({res,relations:r},im){
	const g=res.graph,{at,edges}=primitives(res),out=[]
	const U=p=>p[0]*r.frame.d[0]+p[1]*r.frame.d[1]
	const V=p=>p[0]*r.frame.n[0]+p[1]*r.frame.n[1]
	const used=new Set([...r.beams,...r.stems].flatMap(t=>t.lineIds).concat(r.staves.flatMap(t=>t.rows.flatMap(q=>q.lineIds))))
	for(const alt of r.signals.filter(t=>t.kind==='portativ-ambiguu'&&t.staves?.length===2)){
		const s=r.stems.find(t=>t.id===only(alt.stems)),h=r.heads.find(t=>t.id===only(alt.heads))
		if(!s?.freePoint||!s.headPoint||!h||s.staff!==h.staff||s.beams.length||s.beamCount||only(h.stems)!==s.id||only(s.heads)!==h.id)continue
		const signals=r.signals.filter(t=>t.stems?.includes(s.id)||t.heads?.includes(h.id))
		const flag=only(signals.filter(t=>t.kind==='steag-ambiguu'))
		if(!flag||!flag.items||s.alternatives?.some(t=>t.source!=='steag')||signals.some(t=>t!==flag&&t!==alt&&t.kind!=='tijă-curată-gol'))continue
		const link=only(r.links.headStem.filter(t=>t.headId===h.id||t.stemId===s.id))
		if(link?.headId!==h.id||link.stemId!==s.id||r.links.accidentalHead.some(t=>t.headId===h.id))continue
		const m=g.masses.find(q=>q.id===only(flag.items.filter(i=>i.kind==='masă'))?.id)
		if(!m||m.through.length!==2||!m.runs.length||!pixels(m).every(([x,y])=>im.v[y*im.width+x]))continue
		if(r.symbols.some(t=>t.masses?.includes(m.id)||t.heads?.includes(h.id))||r.heads.some(q=>q.x===m.x&&q.y===m.y))continue
		const a=only(g.nodes.filter(v=>xy(v).join()===s.headPoint.join())),z=only(g.nodes.filter(v=>xy(v).join()===s.freePoint.join()))
		if(!a||!z||a.masses.length||z.masses.length||at.get(a.id)?.length!==1)continue
		const shaft=at.get(a.id)[0]
		if(![shaft.a,shaft.b].includes(z.id)||!edges.get(shaft.id).some(i=>s.lineIds.includes(i))||!supported([shaft],g.nodes,im))continue
		const strokes=flag.items.filter(i=>i.kind==='trăsătură').map(i=>r.unexplained.find(q=>q.kind===i.kind&&q.id===i.id))
		const lines=m.through.map(pair=>only(strokes.filter(t=>t&&!t.class&&pair.every(i=>t.edges.includes(i)))))
		if(lines.some(t=>!t)||lines[0]===lines[1])continue
		const near=only(lines.filter(t=>at.get(z.id).filter(e=>t.edges.includes(e.id)).length===2))
		if(!near)continue
		const far=lines.find(t=>t!==near)
		const paths=[near,far].map(t=>g.edges.filter(e=>t.edges.includes(e.id)))
		if(paths.some(es=>!es.length||!es.every(e=>supported([e],g.nodes,im))||
			!edges.get(es[0].id).some(i=>!used.has(i)&&es.every(e=>edges.get(e.id).includes(i)))))continue
		const sign=Math.sign(V(xy(z))-V(xy(a)))
		const heights=paths[1].flatMap(e=>e.points.map(V))
		const dest=only(r.staves.filter(st=>alt.staves.includes(st.id)&&heights.every(v=>sign*(v-V(xy(z)))>0&&
			st.rows.every(row=>sign*(row.a+row.b*U(xy(z))-v)>0))))
		if(!dest||dest.id===s.staff)continue
		out.push({stem:s.id,head:h.id,root:a.id,tip:z.id,x:z.x,y:z.y,mass:m.id,staff:dest.id,staves:alt.staves,
			lines:[near.id,far.id],edges:[shaft.id,...paths.flat().map(e=>e.id)]})
	}
	return out.filter(p=>!out.some(q=>p!==q&&(p.stem===q.stem||p.mass===q.mass||p.lines.some(i=>q.lines.includes(i)))))
}
function apply({relations:r},p){
	const {s}=require('./pen-beam-interior').reverse(r,p,'pen-ledger-pivot')
	const signal=r.signals.at(-1),h=r.heads.find(t=>t.id===p.head)
	signal.staves=p.staves
	const strokes=p.lines.map(id=>r.unexplained.find(t=>t.kind==='trăsătură'&&t.id===id))
	signal.prior.strokes=structuredClone(strokes)
	s.staff=h.staff=p.staff
	delete s.u
	delete s.vTop
	delete s.vBottom
	for(const t of strokes){
		t.class='linie-suplimentară'
		t.ledgerHeads=[p.head]
		t.staves=[p.staff]
		t.measures=[]
		t.hypothesis=true
		for(const c of t.stemContacts||[])if(c.stem===s.id)c.at='cap'
	}
}
module.exports={candidates,apply}
