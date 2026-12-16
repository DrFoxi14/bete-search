'use strict'
const {evidence}=require('./beam-lanes')
const {singlePath}=require('./chord-path')
const ends=e=>[e.a,e.b]
const other=(e,v)=>e.a===v?e.b:e.a
const sorted=a=>[...new Set(a)].sort((a,b)=>a-b)

// A secondary branch shares a staff row at the first junction of the
// shaft after its beam tip. Require a separate continuation of the row
// on each side and a free end on the branch itself.
function hooks(ctx,im){
	const {g,r,edges,free,rows}=ctx
	const {valid,ink,incident}=evidence(ctx,im)
	const U=p=>p[0]*r.frame.d[0]+p[1]*r.frame.d[1]
	const u=i=>U([g.nodes[i].x,g.nodes[i].y])
	const labels=e=>[...new Set(e.lineIds.filter(i=>rows.has(i)&&ink(i).includes(e)).map(i=>rows.get(i)))]
	const out=[]
	for(const s of r.stems){
		if(!s.freePoint||!s.headPoint||!s.heads.length||s.beams.length!==1||s.beamCount!==1)continue
		const [id]=s.beams,b=r.beams.find(b=>b.id===id)
		if(!b||b.stems.length<2||!b.stems.includes(s.id))continue
		const links=r.links.beamStem.filter(t=>t.stemId===s.id)
		if(links.length!==1||links[0].beamId!==id||r.beams.some(q=>q!==b&&q.stems.includes(s.id)))continue
		const peers=r.stems.filter(q=>q!==s&&b.stems.includes(q.id))
		if(peers.length!==b.stems.length-1||peers.some(q=>!q.freePoint||!q.beams.includes(id)))continue
		const shaft=[...new Set(s.lineIds.flatMap(i=>edges.get(i)))]
		const vertices=sorted(shaft.flatMap(ends))
		const at=pt=>vertices.filter(i=>g.nodes[i].x===pt[0]&&g.nodes[i].y===pt[1])
		const a=at(s.freePoint),z=at(s.headPoint)
		if(a.length!==1||z.length!==1)continue
		const path=singlePath(shaft.map(e=>({ends:ends(e),e})),a[0],z[0])
		if(!path||path.route.length<2||!path.route.every(t=>valid([t.e])))continue
		const along=new Set(path.route.map(q=>q.e))
		const root=path.vertices.find(i=>i!==a[0]&&incident[i].length>2)
		if(root==null||root===z[0]||g.nodes[root].masses.length)continue
		const sides=incident[root].filter(e=>!along.has(e))
		if(sides.length!==2)continue
		for(const bridge of sides){
			const [side]=sides.filter(e=>e!==bridge),levels=labels(side)
			if(levels.length!==1||!levels[0].startsWith(s.staff+'/'))continue
			const [level]=levels,w=other(bridge,root)
			if(path.vertices.includes(w)||incident[w].length!==3||g.nodes[w].masses.length)continue
			const back=incident[w].filter(e=>e!==bridge&&labels(e).includes(level))
			if(back.length!==1)continue
			const [arm]=incident[w].filter(e=>e!==bridge&&e!==back[0]),tip=other(arm,w)
			if(incident[tip].length!==1||g.nodes[tip].masses.length||labels(arm).length)continue
			const order=[other(side,root),root,w,other(back[0],w)].map(u)
			if(!order.slice(1).every((x,k)=>x>order[k])&&!order.slice(1).every((x,k)=>x<order[k]))continue
			if(!peers.some(q=>(U(q.freePoint)-u(w))*(u(w)-u(root))>0))continue
			const body=[bridge,arm],support=[side,back[0]]
			if(!valid([...body,...support]))continue
			const lines=arm.lineIds.filter(i=>free(i)&&ink(i).length===body.length&&body.every(e=>ink(i).includes(e)))
			if(lines.length!==1)continue
			const [line]=lines
			if(r.beams.some(q=>q.lineIds.some(i=>ink(i).some(e=>body.includes(e)))))continue
			const ids=sorted(body.map(e=>e.id))
			if(r.symbols.some(q=>q.lineIds?.includes(line)||q.edges?.some(i=>ids.includes(i))))continue
			const records=r.unexplained.filter(t=>t.kind==='trăsătură'&&t.edges?.some(i=>ids.includes(i)))
			if(records.some(t=>t.class||r.signals.some(q=>q.items?.some(m=>m.id===t.id&&m.kind===t.kind))))continue
			out.push({stem:s.id,primary:id,root,branch:w,tip,level,line,body:ids,
				support:sorted(support.map(e=>e.id)),shaft:path.route.map(q=>q.e.id),records:sorted(records.map(t=>t.id))})
		}
	}
	return out.filter(t=>!out.some(q=>q!==t&&(q.stem===t.stem||q.body.some(i=>t.body.includes(i))))).sort((a,b)=>a.stem-b.stem)
}
module.exports={hooks}
