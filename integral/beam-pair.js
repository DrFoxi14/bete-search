'use strict'
const {supported}=require('./anchor-cycle')

// Two shafts in an otherwise accounted-for group lack one incidence
// each. The same ink can serve both the staff and the secondary beam.
function pairs({r,g,edges,rows,used},im){
	const out=[]
	for(const b of r.beams){
		const ss=r.stems.filter(s=>b.stems.includes(s.id))
		if(ss.length!==b.stems.length||ss.length<=2)continue
		if(!ss.every(s=>s.heads.length&&s.beams.includes(b.id)&&s.staff===ss[0].staff))continue
		const pair=ss.filter(s=>s.beamCount===s.beams.length+1)
		if(pair.length!==2||ss.some(s=>!pair.includes(s)&&s.beamCount!==s.beams.length))continue
		const options=[]
		for(const [line,es] of edges){
			if(used.has(line)||r.heads.some(h=>h.lineId===line))continue
			if(rows.has(line)&&!rows.get(line).startsWith(ss[0].staff+'/'))continue
			if(es.some(e=>e.lineIds.some(i=>b.lineIds.includes(i))))continue
			const touches=s=>es.some(e=>e.a!==e.b&&e.lineIds.some(i=>s.lineIds.includes(i)))
			if(!pair.every(touches)||r.stems.some(s=>!pair.includes(s)&&touches(s)))continue
			if(!supported(es,g.nodes,im))continue
			options.push({line,parent:b.id,stems:pair.map(s=>s.id),row:rows.get(line),edges:es.map(e=>e.id)})
		}
		if(options.length===1)out.push(options[0])
	}
	return out.filter(c=>!out.some(t=>t!==c&&(t.line===c.line||t.stems.some(i=>c.stems.includes(i)))))
}
module.exports={pairs}
