'use strict'
const {supportedTrace}=require('./beam-chain')
const ends=e=>[e.a,e.b]
function merged({g,r,edges,free,rows,raw},im){
	const vertices=i=>new Set(edges.get(i).flatMap(ends))
	const out=[],degree=g.nodes.map(()=>0)
	for(const e of g.edges)for(const v of ends(e))degree[v]++
	for(const members of r.beamGroups){
		const bars=r.beams.filter(b=>b.stems.some(i=>members.includes(i)))
		if(bars.length!==2||bars.some(b=>b.lineIds.length!==1||!b.stems.every(i=>members.includes(i))))continue
		const [a,b]=bars
		if(a.lineId!==b.lineId||!a.stems.some(i=>b.stems.includes(i)))continue
		const primary=a.lineId,ss=members.map(i=>r.stems.find(s=>s.id===i))
		if(!ss.every(s=>s.heads.length===1&&s.staff===ss[0].staff&&s.lineIds.length===1&&
			edges.get(s.lineId).some(e=>e.lineIds.includes(primary))))continue
		if(ss.some(s=>[...vertices(s.lineId)].some(v=>degree[v]!==g.nodes[v].degree)))continue
		const options=[...rows].filter(([i,k])=>k.startsWith(ss[0].staff+'/')&&edges.get(i).some(e=>e.lineIds.includes(primary))&&
			ss.every(s=>[...vertices(i)].some(v=>vertices(s.lineId).has(v))))
		if(options.length!==1)continue
		const second=options[0][0],boundary=new Set([...vertices(primary),...vertices(second)])
		const tips=[],hooks=[]
		for(const s of ss){
			const es=edges.get(s.lineId)
			for(const e of es){
				if(e.lineIds.some(i=>rows.has(i)||i===primary))continue
				const residual=e.lineIds.filter(free)
				const near=ends(e).some(v=>es.some(t=>t!==e&&ends(t).includes(v)&&ends(t).some(k=>vertices(primary).has(k))))
				if(residual.length===1&&near&&edges.get(residual[0]).some(t=>ends(t).some(v=>g.nodes[v].degree===1))){
					hooks.push({id:s.id,line:residual[0]})
					continue
				}
				if(ends(e).some(v=>boundary.has(v))||!ends(e).some(v=>g.nodes[v].degree===1))continue
				const pts=residual.length===1?raw.get(residual[0]).points:e.points
				const tip=g.nodes[ends(e).find(v=>g.nodes[v].degree===1)]
				const xy=(residual.length?pts[pts.length>>1]:[tip.x,tip.y]).map(Math.round)
				const fork=ends(e).find(i=>g.nodes[i].degree>2)
				const contacts=[...vertices(second)].filter(i=>vertices(s.lineId).has(i))
				if(!residual.length&&(fork===undefined||contacts.length!==1))continue
				const start=g.nodes[fork],end=g.nodes[contacts[0]]
				tips.push({id:s.id,xy,extension:residual[0],seg:residual.length?undefined:{x1:start.x,y1:start.y,x2:end.x,y2:end.y}})
			}
		}
		if(!hooks.length||tips.length!==2||new Set(tips.map(t=>t.id)).size!==tips.length)continue
		if(!tips.every(t=>im.v[t.xy[1]*im.width+t.xy[0]]))continue
		if(![primary,second,...ss.map(s=>s.lineId),...hooks.map(t=>t.line)].every(i=>supportedTrace(edges.get(i),g,im)))continue
		for(const h of hooks){
			const es=edges.get(h.line)
			if(es.length===1&&es[0].points.every(([x,y])=>im.v[Math.round(y)*im.width+Math.round(x)]))h.edge=es[0].id
		}
		out.push({merge:[a.id,b.id],members,beams:[second,...hooks.map(t=>t.line)],hooks,tips})
	}
	return out
}
module.exports={merged}
