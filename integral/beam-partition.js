'use strict'
const {supported}=require('./anchor-cycle')
const ends=e=>[e.a,e.b]
function partition({r,edges,g,rows},im){
	const changes=[]
	const valid=i=>!rows.has(i)&&supported(edges.get(i),g.nodes,im)
	const carriers=ids=>r.stems.filter(s=>ids.includes(s.id))
	for(const b of r.beams){
		if(b.lineIds.length!==2||new Set(b.lineIds).size!==2||!b.lineIds.every(valid))continue
		if(r.beams.some(t=>t!==b&&t.lineIds.some(i=>b.lineIds.includes(i))))continue
		const ss=carriers(b.stems)
		if(ss.length!==b.stems.length||!ss.every(s=>s.beams.length===1&&s.beams[0]===b.id&&s.heads.length))continue
		const pairs=[]
		for(const line of b.lineIds){
			const es=edges.get(line)
			if(es.length!==1)continue
			const [e]=es
			if(e.a===e.b||e.lineIds.some(i=>rows.has(i)))continue
			const hits=r.stems.filter(s=>s.lineIds.some(i=>e.lineIds.includes(i)))
			if(hits.length!==2||!hits.every(s=>ss.includes(s)&&s.beamCount===2))continue
			// Each stem must continue independently at a different vertex.
			const ports=hits.map(s=>ends(e).filter(v=>edges.get(s.lineId).some(t=>
				t!==e&&ends(t).includes(v)&&!ends(t).every(i=>ends(e).includes(i))&&
				!hits.some(h=>s!==h&&t.lineIds.includes(h.lineId)))))
			if(ports.every(a=>a.length===1)&&ports[0][0]!==ports[1][0])pairs.push({line,stems:hits.map(s=>s.id)})
		}
		if(!pairs.length)continue
		const parts=b.lineIds.map(line=>pairs.find(p=>p.line===line)||{line,stems:b.stems})
		if(!ss.every(s=>parts.filter(t=>t.stems.includes(s.id)).length===s.beamCount))continue
		if(!parts.some(p=>p.stems.length===ss.length))continue
		changes.push({parent:b.id,parts})
	}
	return changes
}
function nested({r,edges,g,rows},im){
	const changes=[]
	for(const b of r.beams){
		if(b.stems.length<2||b.lineIds.length!==1)continue
		const ss=r.stems.filter(s=>b.stems.includes(s.id))
		if(ss.length!==b.stems.length||!ss.every(s=>s.beamCount===1&&s.beams.length===2&&s.beams.includes(b.id)))continue
		const roots=r.beams.filter(t=>t.stems.length>b.stems.length&&ss.every(s=>s.beams.includes(t.id)&&t.stems.includes(s.id)))
		if(roots.length!==1||roots[0].lineIds.length!==1)continue
		const line=b.lineIds[0],root=roots[0].lineIds[0]
		if(line===root||[line,root].some(i=>rows.has(i)||!supported(edges.get(i),g.nodes,im)))continue
		const es=edges.get(line)
		if(!es.every(e=>ss.some(s=>e.lineIds.includes(s.lineId))&&!e.lineIds.includes(root)))continue
		const owners=r.stems.filter(s=>es.some(e=>e.lineIds.includes(s.lineId)))
		if(owners.length!==ss.length||!ss.every(s=>owners.includes(s)))continue
		changes.push({secondary:b.id,primary:roots[0].id,stems:b.stems})
	}
	return changes
}
module.exports={partition,nested}
