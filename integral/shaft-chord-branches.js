'use strict'
const {evidence}=require('./beam-lanes')
const {singlePath}=require('./chord-path')
const ends=e=>[e.a,e.b]
const unique=a=>[...new Set(a)]
const sorted=a=>a.sort((a,b)=>a-b)
const path=(es,a,b)=>singlePath(es.map(e=>({ends:ends(e),e})),a,b)

function hooks(ctx,im){
	const {g,r,edges,free,rows}=ctx
	const {ink,incident,valid,strokes}=evidence(ctx,im)
	const out=[]
	const onRow=e=>e.lineIds.some(i=>rows.has(i))
	const shafts=new Set(r.stems.flatMap(s=>s.lineIds))
	for(const b of r.barlines){
		if(b.staves.length!==1||b.lineIds.length!==1||b.hypothesis)continue
		const [line]=b.lineIds,[staff]=b.staves
		const es=edges.get(line),sites=unique(es.flatMap(ends))
		const pins=[[b.x1,b.y1],[b.x2,b.y2]].map(([x,y])=>sites.filter(v=>g.nodes[v].x===x&&g.nodes[v].y===y))
		if(pins.some(a=>a.length!==1))continue
		const shaft=path(es,...pins.flat())
		if(!shaft)continue
		const route=shaft.route.map(a=>a.e),vs=shaft.vertices
		if(!valid(route)||r.signals.some(t=>t.between?.includes(b.id)))continue
		const options=unique(vs.flatMap(v=>incident[v].flatMap(e=>e.lineIds.filter(i=>free(i)&&ink(i).includes(e)))))
		const heads=[]
		for(const i of options){
			if(r.heads.some(h=>h.lineId===i))continue
			const off=ink(i).filter(e=>!route.includes(e))
			const body=off.filter(e=>!(onRow(e)&&e.lineIds.some(k=>shafts.has(k))))
			const nodes=unique(body.flatMap(ends)),roots=nodes.filter(v=>vs.includes(v))
			const tips=nodes.filter(v=>incident[v].length===1&&!vs.includes(v))
			if(roots.length!==1||tips.length!==1||!valid(body))continue
			const [root]=roots,[tip]=tips,arm=path(body,root,tip)
			if(!arm||arm.route.length!==body.length||body.every(onRow))continue
			if(off.some(e=>!body.includes(e)&&!ends(e).includes(root)))continue
			const records=strokes.filter(t=>t.edges.some(id=>body.some(e=>e.id===id)))
			if(!records.length||records.some(t=>t.assignedStem!=null||t.touches?.heads?.length))continue
			heads.push({line:i,root,tip,independent:!onRow(arm.route[0].e),wrap:pins.flat().includes(root)&&route.some(e=>ends(e).includes(root)&&ink(i).includes(e)),edges:sorted(body.map(e=>e.id)),records:sorted(records.map(t=>t.id))})
		}
		if(heads.length<2||!heads.some(t=>t.independent||t.wrap)||unique(heads.map(t=>t.root)).length!==heads.length)continue
		const end=vs.filter((v,j)=>j===0||j===vs.length-1).filter(v=>heads.some(h=>h.root===v))
		if(!end.length&&!heads.some(h=>[vs[1],vs.at(-2)].includes(h.root)))continue
		const body=heads.flatMap(t=>t.edges)
		if(unique(body).length!==body.length)continue
		const lines=[line,...heads.map(t=>t.line)],all=sorted([...route.map(e=>e.id),...body])
		if(r.symbols.some(t=>t.lineIds?.some(i=>lines.includes(i))||t.edges?.some(i=>all.includes(i))))continue
		const columns=r.columns.filter(t=>t.between?.includes(b.id)||t.measures?.some(m=>m.bars.includes(b.id)))
		if(columns.some(t=>t.measures.length!==1||t.measures[0].staff!==staff||!t.between.includes(b.id)))continue
		heads.sort((x,y)=>vs.indexOf(x.root)-vs.indexOf(y.root))
		out.push({bar:b.id,staff,line,heads,edges:all,vertices:vs,columns:columns.map(t=>t.id)})
	}
	return out.filter(p=>!out.some(q=>q!==p&&(p.edges.some(i=>q.edges.includes(i))||
		p.heads.some(h=>q.heads.some(t=>h.line===t.line))))).sort((a,b)=>a.bar-b.bar)
}
module.exports={hooks}
