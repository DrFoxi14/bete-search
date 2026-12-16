'use strict'
const {evidence}=require('./beam-lanes')
const {sampled}=require('./anchor-cycle')
const ends=e=>[e.a,e.b]
const sorted=a=>a.sort((a,b)=>a-b)
function hooks(ctx,im){
	const {g,r,raw,rows,isolated}=ctx,{incident,ink,valid}=evidence(ctx,im)
	const proj=d=>([x,y])=>x*d[0]+y*d[1]
	const U=proj(r.frame.d),V=proj(r.frame.n)
	const facing=s=>s.freePoint&&s.headPoint&&Math.sign(V(s.freePoint)-V(s.headPoint))
	const pixel=([x,y])=>!!im.v[Math.round(x)+im.width*Math.round(y)]
	const out=[]
	for(const b of r.beams){
		if(b.lineIds.length!==1||b.stems.length<2||rows.has(b.lineIds[0]))continue
		const base=r.stems.filter(s=>b.stems.includes(s.id))
		if(base.length!==b.stems.length||!base.every(s=>s.heads.length&&s.beams.length===1&&s.beams[0]===b.id&&s.beamCount===1))continue
		const links=r.links.beamStem.filter(t=>t.beamId===b.id)
		if(links.length!==base.length||base.some(s=>!links.some(t=>t.stemId===s.id)))continue
		const {staff}=base[0],dir=facing(base[0])
		if(!dir||base.some(s=>s.staff!==staff||facing(s)!==dir))continue
		const groups=r.beamGroups.filter(a=>a.some(i=>b.stems.includes(i)))
		if(groups.length!==1||groups[0].length!==base.length||!base.every(s=>groups[0].includes(s.id)))continue
		base.sort((a,b)=>U(a.freePoint)-U(b.freePoint))
		const [line]=b.lineIds,trace=raw.get(line).points
		for(const s of isolated){
			if(s.staff!==staff||facing(s)!==dir||s.lineIds.length!==1||!s.heads.length)continue
			if(r.links.beamStem.some(t=>t.stemId===s.id)||r.beams.some(t=>t.stems.includes(s.id)))continue
			const u=U(s.freePoint)
			const k=base.findIndex(t=>U(t.freePoint)>u)
			if(k<=0)continue
			const left=base[k-1],right=base[k]
			if(U(left.freePoint)>=u)continue
			const tips=[...new Set(ink(s.lineId).flatMap(ends))].filter(v=>g.nodes[v].x===s.freePoint[0]&&g.nodes[v].y===s.freePoint[1])
			if(tips.length!==1)continue
			const arms=incident[tips[0]],shaft=arms.filter(e=>e.lineIds.includes(s.lineId))
			if(shaft.length!==1||!valid(shaft))continue
			const sides=arms.filter(e=>e!==shaft[0])
			const labels=new Set(sides.flatMap(e=>e.lineIds.map(i=>rows.get(i)).filter(Boolean)))
			if(sides.length&&(labels.size!==1||sides.some(e=>!e.lineIds.some(i=>rows.has(i))||!valid([e]))))continue
			const crosses=[]
			for(let j=1;j<trace.length;j++){
				const a=trace[j-1],z=trace[j],low=Math.min(U(a),U(z)),high=Math.max(U(a),U(z))
				if(low<=u&&u<high){
					const t=(u-U(a))/(U(z)-U(a))
					crosses.push(a.map((x,i)=>x+t*(z[i]-x)))
				}
			}
			if(crosses.length!==1)continue
			const [point]=crosses
			if(dir*(V(point)-V(s.freePoint))<=0)continue
			const rayPoints=sampled({points:[s.freePoint,point]}).points,ray=rayPoints.map(pixel)
			if(!ray[0]||!ray.at(-1)||ray.every(Boolean))continue
			const start=ray.indexOf(false),end=ray.lastIndexOf(false)
			const inner=rayPoints.slice(start,end+1).filter(pixel)
			// The row either crosses the gap or meets the shaft tip.
			// A second independent obstruction leaves ownership open.
			if(Boolean(inner.length)===Boolean(sides.length))continue
			const key=p=>p.map(Math.round).join()
			const hits=new Set((inner.length?inner:rayPoints.slice(0,start)).map(key))
			const witnesses=[]
			for(const [id,label] of rows){
				if(!label.startsWith(staff+'/'))continue
				const pts=sampled(raw.get(id)).points
				if(!pts.some(p=>hits.has(key(p))))continue
				// Both sides must be reached within the same foreground run.
				let crossing=false,low=false,high=false,touch=false
				for(const pt of pts){
					if(!pixel(pt)){low=high=touch=false;continue}
					low||=U(pt)<u
					high||=U(pt)>u
					touch||=hits.has(key(pt))
					if(low&&high&&touch){crossing=true;break}
				}
				if(!crossing)continue
				witnesses.push({id,label})
			}
			if(new Set(witnesses.map(t=>t.label)).size!==1||sides.length&&!labels.has(witnesses[0].label))continue
			const first=ray.indexOf(true,start),last=ray.lastIndexOf(true,end)
			if(!ray.slice(first,last+1).every(Boolean))continue
			const span=sampled({points:trace}).points.filter(p=>U(left.freePoint)<=U(p)&&U(p)<=U(right.freePoint))
			if(!span.length||!span.every(pixel))continue
			out.push({beam:b.id,line,stem:s.id,tip:tips[0],row:witnesses[0].label,edge:shaft[0].id,branches:sorted(sides.map(e=>e.id)),left:left.id,right:right.id,base:sorted([...b.stems])})
		}
	}
	return out.filter(p=>!out.some(q=>q!==p&&(p.stem===q.stem||p.beam===q.beam&&p.left===q.left))).sort((a,b)=>a.stem-b.stem)
}
module.exports={hooks}
