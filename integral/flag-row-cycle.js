'use strict'
const {evidence}=require('./beam-lanes')
const {singlePath}=require('./chord-path')
const ends=e=>[e.a,e.b]
const sorted=a=>[...a].sort((a,b)=>a-b)

// Two independent arms from a stem junction are joined again by a row.
// Exactly one arm continues the original shaft carrier beyond the fork.
function pairs(ctx,im){
	const {r,g,rows}=ctx,{byId,incident,ink,valid}=evidence(ctx,im),out=[]
	for(const t of r.signals){
		if(t.kind!=='steag-ambiguu'||t.flags!==1||t.stems?.length!==1||!t.items?.length)continue
		const [stem]=t.stems,s=r.stems.find(q=>q.id===stem)
		if(!s?.freePoint||s.beams.length||!s.heads.length||s.lineIds.length!==1)continue
		if(r.signals.some(q=>q!==t&&q.kind==='steag-ambiguu'&&q.stems?.includes(stem)))continue
		const roots=g.nodes.filter(n=>n.x===s.freePoint[0]&&n.y===s.freePoint[1])
		if(roots.length!==1)continue
		const root=roots[0].id,shaft=ink(s.lineIds[0])
		const us=t.items.map(i=>r.unexplained.find(u=>u.kind==='trăsătură'&&i.kind===u.kind&&u.id===i.id))
		if(us.some(u=>!u?.edges?.length||u.class||r.signals.some(q=>q!==t&&q.items?.some(i=>i.kind===u.kind&&i.id===u.id))))continue
		const es=us.flatMap(u=>u.edges.map(i=>byId.get(i)))
		if(new Set(es).size!==es.length||!valid(es))continue
		const vs=[...new Set(es.flatMap(ends))],tips=vs.filter(i=>incident[i].length===1)
		if(tips.length!==2||vs.some(i=>g.nodes[i].masses.length))continue
		const arms=tips.map(i=>singlePath(es.map(e=>({ends:ends(e),e})),root,i))
		if(arms.some(a=>!a)||arms[0].vertices.slice(1).some(i=>arms[1].vertices.includes(i)))continue
		if(arms[0].route.length+arms[1].route.length!==es.length)continue
		const cross=g.edges.filter(e=>!es.includes(e)&&arms.every(a=>a.vertices.slice(1,-1).some(i=>ends(e).includes(i))))
		if(cross.length!==1||!valid([...es,...cross]))continue
		const [bridge]=cross,lines=bridge.lineIds.filter(i=>rows.has(i))
		if(lines.length!==1||!rows.get(lines[0]).startsWith(s.staff+'/'))continue
		const support=ink(lines[0]).filter(e=>e!==bridge&&!es.includes(e)&&ends(e).some(i=>ends(bridge).includes(i)))
		if(!support.length||!valid([...es,bridge,...support]))continue
		const entry=incident[root].filter(e=>!es.includes(e))
		if(entry.length!==1||!shaft.includes(entry[0])||!valid([...es,...entry]))continue
		const first=arms.filter(a=>shaft.includes(a.route[0].e))
		if(first.length!==1)continue
		const ordered=[first[0],arms.find(a=>a!==first[0])]
		const parts=ordered.map(a=>{
			const edges=a.route.map(q=>q.e.id)
			const items=us.filter(u=>u.edges.every(i=>edges.includes(i))).map(u=>u.id)
			return {tip:a.vertices.at(-1),edges,items:sorted(items)}
		})
		if(parts.some(a=>!a.items.length)||parts[0].items.length+parts[1].items.length!==us.length)continue
		out.push({stem,heads:sorted(s.heads),root,entry:entry[0].id,bridge:bridge.id,row:rows.get(lines[0]),support:sorted(support.map(e=>e.id)),parts})
	}
	return out.sort((a,b)=>a.stem-b.stem)
}
module.exports={pairs}
