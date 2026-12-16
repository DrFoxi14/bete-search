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
		if(r.columns.some(t=>t.between?.includes(b.id)||t.measures?.some(m=>m.bars.includes(b.id))))continue
		const options=unique(vs.flatMap(v=>incident[v].flatMap(e=>e.lineIds.filter(free))))
		const forks=[],peers=[]
		for(const i of options){
			if(r.heads.some(h=>h.lineId===i))continue
			const off=edges.get(i).filter(e=>!route.includes(e))
			const body=off.filter(e=>ink(i).includes(e)||!onRow(e))
			const nodes=unique(body.flatMap(ends)),roots=nodes.filter(v=>vs.includes(v))
			const tips=nodes.filter(v=>incident[v].length===1&&!vs.includes(v))
			if(roots.length!==1||!body.some(e=>ink(i).includes(e))||!valid(body))continue
			const [root]=roots
			const records=strokes.filter(t=>t.edges.some(id=>body.some(e=>e.id===id)))
			if(!records.length||records.some(t=>t.assignedStem!=null||t.touches?.heads?.length))continue
			const arm={line:i,root,records:sorted(records.map(t=>t.id)),edges:sorted(body.map(e=>e.id))}
			if(tips.length===2){
				// Both prongs terminate freely off the staff and join a
				// single route to the shaft, not two unrelated row ends.
				const prongs=tips.map(t=>incident[t][0])
				if(prongs.some(onRow))continue
				const centers=unique(prongs.flatMap(ends)).filter(v=>prongs.every(e=>ends(e).includes(v)))
				if(centers.length!==1||incident[centers[0]].length!==3)continue
				const trunk=path(body,root,centers[0])
				if(!trunk||trunk.route.length+prongs.length!==body.length)continue
				forks.push({...arm,center:centers[0],tips:sorted(tips)})
			}else if(tips.length===1&&body.every(onRow)&&body.every(e=>ink(i).includes(e))){
				const branch=path(body,root,tips[0])
				if(branch?.route.length===body.length)peers.push({...arm,tip:tips[0]})
			}else if(!tips.length&&!body.some(onRow)){
				// The separate branch closes through the next row junction.
				const back=off.filter(e=>!body.includes(e)&&onRow(e)&&ends(e).some(v=>vs.includes(v)&&v!==root))
				if(back.length!==1||!valid(back))continue
				const v=ends(back[0]).find(v=>vs.includes(v)),w=ends(back[0]).find(v=>!vs.includes(v))
				if(Math.abs(vs.indexOf(v)-vs.indexOf(root))!==1||w==null)continue
				const branch=path(body,root,w)
				if(branch?.route.length===body.length)peers.push({...arm,back:v,edges:sorted([...arm.edges,back[0].id])})
			}
		}
		if(forks.length!==1||peers.length!==1)continue
		const [fork]=forks,[peer]=peers
		if(fork.root===peer.root||peer.back===fork.root)continue
		const heads=[fork,peer].sort((a,b)=>vs.indexOf(a.root)-vs.indexOf(b.root))
		const all=sorted([...route.map(e=>e.id),...heads.flatMap(t=>t.edges)])
		if(unique(all).length!==all.length)continue
		const lines=[line,...heads.map(t=>t.line)]
		if(r.symbols.some(t=>t.lineIds?.some(i=>lines.includes(i))||t.edges?.some(i=>all.includes(i))))continue
		out.push({bar:b.id,staff,line,heads,edges:all,vertices:vs,columns:[]})
	}
	return out.filter(p=>!out.some(q=>q!==p&&(p.edges.some(i=>q.edges.includes(i))||
		p.heads.some(h=>q.heads.some(t=>h.line===t.line))))).sort((a,b)=>a.bar-b.bar)
}
module.exports={hooks}
