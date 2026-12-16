'use strict'
const {evidence}=require('./beam-lanes')
const one=a=>a.length===1?a[0]:undefined
const other=(e,v)=>e.a===v?e.b:e.a
function contacts(ctx,im){
	const {g,r,rows,free}=ctx,{incident,ink,valid}=evidence(ctx,im)
	const claimed=new Set(r.symbols.flatMap(s=>s.edges||[]))
	const on=(e,s)=>s.lineIds.some(i=>ink(i).includes(e))
	const row=e=>one(e.lineIds.filter(i=>rows.has(i)&&ink(i).includes(e)))
	const out=[]
	for(const gap of r.signals.filter(t=>t.kind==='cap-prin-gol')){
		const h=r.heads.find(t=>t.id===one(gap.heads||[]))
		const s=r.stems.find(t=>t.id===one(gap.stems||[]))
		if(!h||!s||s.staff!==h.staff||one(s.heads)!==h.id||one(h.stems)!==s.id||!s.headPoint)continue
		if(!one(r.links.headStem.filter(t=>t.headId===h.id||t.stemId===s.id)))continue
		const tip=one(g.nodes.filter(n=>n.x===s.headPoint[0]&&n.y===s.headPoint[1]))
		if(!tip||tip.masses.length)continue
		const bridge=one(incident[tip.id].filter(e=>row(e)!=null&&!on(e,s)))
		if(!bridge||!rows.get(row(bridge)).startsWith(h.staff+'/'))continue
		const joint=other(bridge,tip.id),arms=incident[joint].filter(e=>e!==bridge)
		const t=one(r.stems.filter(v=>v!==s&&arms.filter(e=>on(e,v)).length===2))
		if(!t||t.staff!==s.staff||t.heads.includes(h.id))continue
		const branch=one(arms.filter(e=>!on(e,t)))
		if(!branch||row(branch)!=null)continue
		const fork=other(branch,joint)
		const cross=one(incident[fork].filter(e=>row(e)!=null))
		if(!cross||rows.get(row(cross))!==rows.get(row(bridge)))continue
		const leaf=one(incident[fork].filter(e=>e!==branch&&e!==cross))
		if(!leaf||incident[other(leaf,fork)].length!==1)continue
		const line=one(branch.lineIds.filter(i=>free(i)&&ink(i).includes(branch)&&ink(i).includes(leaf)))
		if(line==null||[branch,leaf].some(e=>claimed.has(e.id)))continue
		// Closed raster cells touching the centre cell are adjacent in the ink graph.
		const x=Math.round(h.x),y=Math.round(h.y)
		if(!im.v[y*im.width+x])continue
		const cells=new Set()
		for(const p of leaf.points)cells.add(p.map(Math.round).join())
		if(![[x,y],[x+1,y],[x-1,y],[x,y+1],[x,y-1]].some(p=>cells.has(p.join())))continue
		if(!valid([bridge,...arms,leaf,cross]))continue
		out.push({source:s.id,target:t.id,head:h.id,line,joint,fork,branch:branch.id,leaf:leaf.id,
			edges:[bridge,...arms,leaf,cross].map(e=>e.id).sort((a,b)=>a-b)})
	}
	return out.filter(c=>!out.some(t=>t!==c&&[t.source,t.target].some(i=>[c.source,c.target].includes(i))))
		.sort((a,b)=>a.head-b.head)
}
module.exports={contacts}
