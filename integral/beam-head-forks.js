'use strict'
const {evidence}=require('./beam-lanes')
const {sampled}=require('./anchor-cycle')
const ends=e=>[e.a,e.b]
const other=(e,v)=>e.a+e.b-v
const sorted=a=>[...new Set(a)].sort((a,b)=>a-b)
const ids=es=>sorted(es.map(e=>e.id))
function hooks(ctx,im){
	const {g,r,rows,free}=ctx,{incident,ink,valid,strokes}=evidence(ctx,im)
	const proj=d=>([x,y])=>x*d[0]+y*d[1]
	const U=proj(r.frame.d),V=proj(r.frame.n)
	const xy=v=>[g.nodes[v].x,g.nodes[v].y]
	const between=(v,a,b)=>(v-a)*(v-b)<0
	const forks=[]
	for(const n of g.nodes){
		const root=n.id,arms=incident[root]
		const leaves=arms.filter(e=>incident[other(e,root)].length===1)
		if(leaves.length!==2||n.masses.length)continue
		const lines=leaves[0].lineIds.filter(i=>free(i)&&leaves[1].lineIds.includes(i))
		if(lines.length!==1)continue
		const [line]=lines,es=[...new Set([...leaves,...ink(line)])]
		if(!es.some(e=>!leaves.includes(e)&&ends(e).includes(root))||!valid(es))continue
		const vs=sorted(es.flatMap(ends))
		if(vs.some(v=>g.nodes[v].masses.length))continue
		const sides=[...new Set(vs.flatMap(v=>incident[v]).filter(e=>!es.includes(e)))]
		const labels=[...new Set(sides.flatMap(e=>e.lineIds.map(i=>rows.get(i)).filter(Boolean)))]
		if(labels.length!==1||sides.length!==2||sides.some(e=>!e.lineIds.some(i=>rows.has(i))||!valid([e])))continue
		const body=ids(es)
		const records=strokes.filter(t=>t.edges.some(i=>body.includes(i)))
		if(!records.length||records.some(t=>t.class||t.touches.heads.length||t.touches.stems.length))continue
		if(r.symbols.some(t=>t.lineIds?.includes(line)||t.edges?.some(i=>body.includes(i))))continue
		forks.push({root,line,row:labels[0],body,records:sorted(records.map(t=>t.id)),branches:ids(sides)})
	}
	const options=[]
	for(const s of r.stems){
		if(s.beams.length!==1||s.heads.length!==1||!s.headPoint||!s.freePoint)continue
		const h=r.heads.find(t=>t.id===s.heads[0])
		if(!h||h.stems.length!==1||h.staff!==s.staff)continue
		if(r.links.accidentalHead.some(t=>t.headId===h.id)||r.unexplained.some(t=>t.touches?.heads?.includes(h.id)))continue
		const [beam]=s.beams
		if(!r.beams.some(t=>t.id===beam&&t.stems.includes(s.id))||!r.links.beamStem.some(t=>t.beamId===beam&&t.stemId===s.id))continue
		if(r.links.headStem.filter(t=>t.headId===h.id&&t.stemId===s.id).length!==1)continue
		const tip=g.nodes.find(t=>t.x===s.headPoint[0]&&t.y===s.headPoint[1])
		if(!tip||incident[tip.id].length!==1||tip.masses.length)continue
		const [e]=incident[tip.id]
		if(!e.lineIds.includes(s.lineId)||!valid([e]))continue
		const old=[h.x,h.y],side=Math.sign(U(old)-U(s.headPoint))
		if(!side||!between(V(s.headPoint),V(s.freePoint),V(old)))continue
		for(const f of forks){
			if(!f.row.startsWith(s.staff+'/'))continue
			const pt=xy(f.root)
			if(!between(V(pt),V(s.headPoint),V(old))||Math.sign(U(pt)-U(s.headPoint))!==side)continue
			if(r.stems.some(t=>t!==s&&t.staff===s.staff&&t.headPoint&&between(U(t.headPoint),U(s.headPoint),U(pt))))continue
			const gap=sampled({points:[s.headPoint,pt]}).points.map(([x,y])=>!!im.v[Math.round(x)+im.width*Math.round(y)])
			if(!gap[0]||!gap.at(-1)||gap.every(Boolean)||gap.slice(gap.indexOf(false),gap.lastIndexOf(false)+1).some(Boolean))continue
			options.push({...f,stem:s.id,head:h.id,beam,shaft:e.id,tip:tip.id,side})
		}
	}
	const unique=options.filter(p=>!options.some(q=>q!==p&&(p.stem===q.stem||p.line===q.line)))
	// Paired proposals must use independent strokes and keep the order
	// of the shaft ends on the same side of one staff row.
	return unique.filter(p=>unique.some(q=>q!==p&&q.beam===p.beam&&q.row===p.row&&q.side===p.side&&
		!q.body.some(i=>p.body.includes(i))&&!q.records.some(i=>p.records.includes(i))&&
		Math.sign(U(xy(p.tip))-U(xy(q.tip)))===Math.sign(U(xy(p.root))-U(xy(q.root)))))
		.sort((a,b)=>a.stem-b.stem)
}
module.exports={hooks}
