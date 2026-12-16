'use strict'
const {evidence}=require('./beam-lanes')
const other=(e,v)=>e.a===v?e.b:e.a
const ids=a=>a.map(e=>e.id).sort((a,b)=>a-b)

// A terminal branch leaves the staff row at the next junction after
// the shaft end. Preserve both continuations of the row.
function forks(ctx,im){
	const {g,r,free,rows}=ctx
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
		const labels=e=>e.lineIds.filter(i=>rows.has(i)&&ink(i).includes(e)).map(i=>rows.get(i))
		const sides=at.filter(e=>!shaft.has(e))
		for(const bridge of sides){
			const side=sides.find(e=>e!==bridge),w=other(bridge,root)
			if(incident[w].length!==3||g.nodes[w].masses.length||nodes[0].masses.length)continue
			const levels=labels(side)
			if(levels.length!==1)continue
			const conflicts=r.signals.filter(q=>q.kind==='portativ-ambiguu'&&q.heads?.includes(head))
			const [staff,row]=levels[0].split('/').map(Number)
			if(conflicts.length){
				const [q]=conflicts
				if(conflicts.length!==1||q.heads.length!==1||q.stems?.length!==1||q.stems[0]!==stem)continue
				if(!q.staves.includes(staff)||!q.staves.includes(s.staff)||!q.incidence?.rows?.some(([i,j])=>i===staff&&j===row))continue
			}else if(staff!==s.staff)continue
			const [level]=levels,back=incident[w].filter(e=>e!==bridge&&labels(e).includes(level))
			if(back.length!==1)continue
			const arm=incident[w].find(e=>e!==bridge&&e!==back[0]),tip=other(arm,w)
			if(incident[tip].length!==1||g.nodes[tip].masses.length||labels(arm).length)continue
			const seq=[other(side,root),root,w,other(back[0],w)].map(i=>g.nodes[i].x*r.frame.d[0]+g.nodes[i].y*r.frame.d[1])
			if(!seq.slice(1).every((x,k)=>x>seq[k])&&!seq.slice(1).every((x,k)=>x<seq[k]))continue
			const lines=bridge.lineIds.filter(i=>free(i)&&arm.lineIds.includes(i)&&ink(i).includes(bridge))
			if(lines.length!==1)continue
			const body=ids([bridge,arm]),support=ids([side,back[0]])
			if(!valid([...shaft,side,bridge,arm,back[0]]))continue
			if(r.symbols.some(q=>q.lineIds?.includes(lines[0])||q.edges?.some(i=>body.includes(i))))continue
			const records=r.unexplained.filter(u=>u.kind==='trăsătură'&&u.edges?.some(i=>body.includes(i)))
			if(records.some(u=>u.class||r.signals.some(q=>q.items?.some(m=>m.id===u.id&&m.kind===u.kind))))continue
			out.push({stem,head,root,branch:w,lines,body,support,shaft:ids([...shaft]),records:ids(records),level,
				...(conflicts.length?{staffChoices:[...conflicts[0].staves]}:{})})
		}
	}
	return out.filter(p=>!out.some(q=>p!==q&&(p.head===q.head||p.lines.some(i=>q.lines.includes(i))))).sort((a,b)=>a.stem-b.stem)
}
module.exports={forks}
