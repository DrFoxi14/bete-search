'use strict'
const {evidence}=require('./beam-lanes')
const sorted=a=>a.sort((a,b)=>a-b)
function separated(im,start,end){
	const key=([x,y])=>Math.round(x)+im.width*Math.round(y)
	const target=key(end),seed=key(start)
	if(!im.v[seed]||!im.v[target])return false
	const region=new Set([seed])
	for(const k of region){
		if(k===target)return false
		for(let dx=-1;dx<=1;dx++)for(let dy=-1;dy<=1;dy++){
			const x=k%im.width+dx,j=k+dx+im.width*dy
			if(x>=0&&x<im.width&&im.v[j])region.add(j)
		}
	}
	return true
}
function hooks(ctx,im){
	const {g,r,raw,free}=ctx,{byId,incident,valid,ink,strokes}=evidence(ctx,im)
	const U=([x,y])=>x*r.frame.d[0]+y*r.frame.d[1]
	const V=([x,y])=>x*r.frame.n[0]+y*r.frame.n[1]
	const pos=v=>[g.nodes[v].x,g.nodes[v].y]
	const point=s=>s.continuation?pos(s.continuation.start):s.headPoint
	const candidates=[]
	for(const n of g.nodes){
		const es=incident[n.id]
		if(es.length!==4||n.masses.length)continue
		const tips=es.map(e=>e.a===n.id?e.b:e.a)
		if(tips.some(v=>incident[v].length!==1||g.nodes[v].masses.length)||!valid(es))continue
		const uses=strokes.filter(t=>t.edges.some(i=>es.some(e=>e.id===i)))
		if(uses.length!==2||uses.some(t=>t.edges.length!==2||t.class||t.assignedStem!=null||t.touches.heads.length))continue
		const lines=[...new Set(es.flatMap(e=>e.lineIds))]
		if(lines.length!==2||!lines.every(free))continue
		const parts=lines.map(i=>ink(i))
		if(parts.some(a=>a.length!==2||a.some(e=>!es.includes(e)))||new Set(parts.flat()).size!==es.length)continue
		const records=parts.map(a=>uses.find(t=>a.every(e=>t.edges.includes(e.id))))
		if(records.some(t=>!t)||records[0]===records[1])continue
		const ids=sorted(es.map(e=>e.id))
		if(r.symbols.some(t=>t.edges?.some(i=>ids.includes(i))||t.lineIds?.some(i=>lines.includes(i))))continue
		const traces=lines.map(i=>raw.get(i).points)
		const ranges=traces.map(ps=>[Math.min(...ps.map(U)),Math.max(...ps.map(U))])
		const j=ranges.findIndex(([a,b],k)=>a<ranges[1-k][0]&&ranges[1-k][1]<b)
		if(j<0)continue
		const [a,b]=ranges[j],inside=p=>a<U(p)&&U(p)<b
		const owners=r.stems.filter(s=>point(s)&&inside(point(s)))
		for(const s of owners){
			if(!s.continuation||s.heads.length||s.beams.length||!s.freePoint)continue
			if(owners.some(t=>t!==s&&t.staff===s.staff)||r.heads.some(h=>h.staff===s.staff&&inside([h.x,h.y])))continue
			const start=point(s),dir=Math.sign(V(start)-V(s.freePoint))
			if(!traces.flat().every(p=>dir*(V(p)-V(start))>0))continue
			const limit=Math.max(...traces.flat().map(p=>dir*V(p)))
			// A different staff between the fragment and this endpoint
			// prevents ownership through the intervening system.
			if([...ctx.rows.keys()].some(i=>raw.get(i).points.some(p=>inside(p)&&dir*V(p)>dir*V(start)&&dir*V(p)<limit)))continue
			const shaft=s.continuation.edges.map(i=>byId.get(i))
			if(!valid(shaft)||!separated(im,n.pixels[0],start))continue
			candidates.push({stem:s.id,staff:s.staff,root:n.id,edges:ids,shaft:shaft.map(e=>e.id),
				head:lines[1-j],ledger:lines[j],body:records[1-j].id,support:records[j].id})
		}
	}
	return candidates.filter(p=>!candidates.some(q=>q!==p&&(p.stem===q.stem||p.root===q.root))).sort((a,b)=>a.stem-b.stem)
}
module.exports={hooks,separated}
