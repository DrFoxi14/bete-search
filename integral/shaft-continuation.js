'use strict'
const {evidence}=require('./beam-lanes')
const {singlePath}=require('./chord-path')
const ends=e=>[e.a,e.b]
const unique=a=>[...new Set(a)]
function hooks(ctx,im){
	const {g,r,edges,rows}=ctx
	const {valid,incident}=evidence(ctx,im),out=[]
	const shafts=r.stems.filter(s=>!s.heads.length&&!s.beams.length&&s.headPoint&&s.freePoint&&
		r.signals.some(t=>t.kind==='punte-deschisă'&&t.stems.includes(s.id)))
	const at=(v,p)=>g.nodes[v].x===p[0]&&g.nodes[v].y===p[1]
	for(const b of r.barlines){
		if(b.staves.length!==1||b.hypothesis||b.lineIds.length!==1)continue
		const [staff]=b.staves,[line]=b.lineIds,es=edges.get(line)
		if([...r.stems,...r.beams].some(t=>t.lineIds.includes(line)))continue
		if(r.signals.some(t=>t.between?.includes(b.id)||t.bars?.some?.(u=>u.bars?.includes(b.id))))continue
		if(r.staffSignals.some(t=>t.barline===b.id))continue
		const columns=r.columns.filter(t=>t.between?.includes(b.id)||t.measures?.some(m=>m.bars.includes(b.id)))
		if(columns.some(t=>t.measures.length!==1||t.measures[0].staff!==staff||!t.between.includes(b.id)))continue
		const vs=unique(es.flatMap(ends))
		const pins=[[b.x1,b.y1],[b.x2,b.y2]].map(p=>vs.filter(v=>at(v,p)))
		if(pins.some(a=>a.length!==1))continue
		for(const s of shafts.filter(t=>t.staff===staff)){
			const joint=pins.flat().find(v=>at(v,s.headPoint))
			if(joint==null||incident[joint].length!==2||g.nodes[joint].masses.length)continue
			const start=pins.flat().find(v=>v!==joint)
			if(start==null||incident[start].length!==1)continue
			const path=singlePath(es.map(e=>({ends:ends(e),e})),start,joint)
			if(!path)continue
			const route=path.route.map(t=>t.e)
			const tail=incident[joint].find(e=>!route.includes(e))
			if(!tail||!ends(tail).some(v=>at(v,s.freePoint)&&incident[v].length===1))continue
			if(!s.lineIds.some(i=>tail.lineIds.includes(i)&&route.at(-1).lineIds.includes(i)))continue
			if(!valid([...route,tail]))continue
			const body=[...route,tail].map(e=>e.id)
			if(r.symbols.some(t=>t.edges?.some(i=>body.includes(i))||t.lineIds?.includes(line)))continue
			const names=r.staves.find(t=>t.id===staff).rows.map((_,j)=>staff+'/'+j)
			const marks=[]
			for(const v of path.vertices.slice(1,-1)){
				const sides=incident[v].filter(e=>!route.includes(e))
				if(!sides.length)continue
				const labels=unique(sides.flatMap(e=>e.lineIds.map(i=>rows.get(i)).filter(Boolean)))
				if(labels.length!==1||!sides.some(e=>valid([e])&&e.lineIds.some(i=>rows.get(i)===labels[0]))){
					marks.length=0
					break
				}
				marks.push({site:v,row:labels[0]})
			}
			if(marks.length!==names.length)continue
			if(marks[0].row!==names[0])names.reverse()
			if(marks.some((m,j)=>m.row!==names[j]))continue
			out.push({bar:b.id,stem:s.id,staff,line,start,joint,marks,edges:body,columns:columns.map(t=>t.id)})
		}
	}
	return out.filter(p=>!out.some(q=>q!==p&&(p.stem===q.stem||p.bar===q.bar||p.edges.some(i=>q.edges.includes(i))))).sort((a,b)=>a.bar-b.bar)
}
module.exports={hooks}
