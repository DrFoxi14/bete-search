'use strict'
const {evidence,chain}=require('./beam-lanes')
const {portSupport}=require('./ink-ports')
const {pixels}=require('./gap-mass')
const {sampled}=require('./anchor-cycle')
const sorted=a=>[...new Set(a)].sort((a,b)=>a-b)
function proposals(ctx,im,terminal){
	const {g,r,raw,free,rows}=ctx,{ink,incident,valid,strokes,byId}=evidence(ctx,im)
	const U=([x,y])=>x*r.frame.d[0]+y*r.frame.d[1]
	const V=([x,y])=>x*r.frame.n[0]+y*r.frame.n[1]
	const xy=v=>[g.nodes[v].x,g.nodes[v].y]
	const pixel=([x,y])=>!!im.v[Math.round(x)+im.width*Math.round(y)]
	const masses=new Map(),out=[]
	let support
	for(const u of r.unexplained){
		if(u.kind!=='masă'||u.touches.heads.length||u.touches.stems.length||u.touches.beams.length||u.touches.barlines.length)continue
		if(r.symbols.some(t=>t.mass===u.id||t.masses?.includes(u.id)))continue
		if(r.signals.some(t=>t.items?.some(q=>q.kind===u.kind&&q.id===u.id)))continue
		const m=g.masses[u.id]
		if(!m?.nodes.length)continue
		const pts=pixels(m)
		if(!pts.every(pixel))continue
		masses.set(m.id,{m,u,pts})
	}
	for(const line of raw.keys()){
		if(!free(line))continue
		const es=ink(line),path=chain(es)
		if(!path)continue
		const pins=path.filter(v=>g.nodes[v].masses.length)
		if(pins.length!==1||g.nodes[pins[0]].masses.length!==1)continue
		if(pins[0]===path[0])path.reverse()
		const tip=path[0],root=path.at(-1),[flag]=g.nodes[root].masses
		if(pins[0]!==root||incident[tip].length!==1||!masses.has(flag))continue
		const sides=path.flatMap(v=>incident[v].filter(e=>!es.includes(e)))
		if(!sides.length||sides.some(e=>!e.lineIds.some(i=>rows.has(i))||!valid([e]))||!valid(es))continue
		const labels=[...new Set(sides.flatMap(e=>e.lineIds.map(i=>rows.get(i)).filter(Boolean)))]
		const staff=Number(labels[0].split('/')[0])
		if(labels.some(t=>!t.startsWith(staff+'/')))continue
		const edges=sorted(es.map(e=>e.id))
		if(r.symbols.some(t=>t.lineIds?.includes(line)||t.edges?.some(i=>edges.includes(i))))continue
		const records=strokes.filter(t=>t.edges.some(i=>edges.includes(i)))
		if(!records.length||records.some(t=>t.touches.heads.length||t.touches.stems.length||t.assignedStem!=null))continue
		// A terminal mass alone cannot distinguish the flag from the
		// stem. Require a second stroke entering a separate port.
		const arms=strokes.filter(t=>!t.class&&t.assignedStem==null&&t.touches.masses.length===1&&t.touches.masses[0]===flag&&
			!t.touches.stems.length&&!t.touches.heads.length&&!t.touches.beams.length&&!t.touches.barlines.length&&
			t.lineIds.some(i=>i!==line&&free(i))&&!t.edges.some(i=>edges.includes(i)))
		if(terminal){
			if(!arms.length)continue
			support??=portSupport(g,im)
			if(!support(g.masses[flag]))continue
			const base={line,staff,tip,root,flag,edges,branches:sorted(sides.map(e=>e.id)),records:sorted(records.map(t=>t.id)),labels:labels.sort()}
			out.push(...terminal(base,arms,path,{incident,ink,valid,strokes,byId}))
			continue
		}
		if(arms.length!==1)continue
		const [arm]=arms,body=arm.edges.map(i=>byId.get(i))
		const walk=chain(body)
		if(!walk||!valid(body)||walk.includes(root)||!walk.some(v=>g.masses[flag].nodes.includes(v)))continue
		if(r.symbols.some(t=>t.edges?.some(i=>arm.edges.includes(i))))continue
		const a=xy(tip),dir=Math.sign(V(a)-V(xy(root)))
		for(const [head,{m,u,pts}] of masses){
			if(head===flag||u.staves.some(i=>i!==staff)||!pts.every(p=>dir*(V(p)-V(a))>0))continue
			if(!pts.some(p=>U(p)<U(a))||!pts.some(p=>U(p)>U(a)))continue
			const crossing=gap(ctx,im,staff,a,[m.x,m.y])
			if(crossing===undefined)continue
			support??=portSupport(g,im)
			if(!support(m)||!support(g.masses[flag]))continue
			out.push({line,staff,tip,root,flag,head,arm:arm.id,body:sorted(arm.edges),edges,branches:sorted(sides.map(e=>e.id)),records:sorted(records.map(t=>t.id)),labels:labels.sort(),crossing})
		}
	}
	if(terminal)return out
	return out.filter(t=>!out.some(v=>v!==t&&(v.line===t.line||[v.head,v.flag].some(i=>i===t.head||i===t.flag)))).sort((a,b)=>a.line-b.line)
}
function gap({r,rows,raw},im,staff,a,b){
	const U=([x,y])=>x*r.frame.d[0]+y*r.frame.d[1]
	const pixel=([x,y])=>!!im.v[Math.round(x)+im.width*Math.round(y)]
	const ptsToHead=sampled({points:[a,b]}).points
	const ray=ptsToHead.map(pixel)
	if(!ray[0]||!ray.at(-1)||!ray.includes(false))return
	// A gap can contain a staff row. Account for the entire
	// intervening ink run, keeping the original raster intact.
	const start=ray.indexOf(false),end=ray.lastIndexOf(false)
	const inner=ray.slice(start,end+1)
	let crossing=null
	if(inner.includes(true)){
		const i=start+inner.indexOf(true),j=start+inner.lastIndexOf(true)
		if(!ray.slice(i,j+1).every(Boolean))return
		const key=p=>p.map(Math.round).join()
		const seen=new Set(ptsToHead.slice(i,j+1).map(key))
		const names=new Set()
		for(const [id,label] of rows){
			if(!label.startsWith(staff+'/'))continue
			const row=sampled(raw.get(id)).points
			for(const [k,q] of row.entries()){
				if(!seen.has(key(q)))continue
				let l=k,h=k
				while(l&&pixel(row[l-1])&&U(row[l-1])===U(q))l--
				while(h+1<row.length&&pixel(row[h+1])&&U(row[h+1])===U(q))h++
				if(!l||h+1>=row.length||!pixel(row[l-1])||!pixel(row[h+1]))continue
				if((U(row[l-1])-U(q))*(U(row[h+1])-U(q))<0)names.add(label)
			}
		}
		if(names.size!==1)return
		crossing=[...names][0]
	}
	return crossing
}
const hooks=(ctx,im)=>proposals(ctx,im)
module.exports={hooks,proposals,gap}
