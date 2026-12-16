'use strict'
const {evidence,chain}=require('./beam-lanes')
const {singlePath}=require('./chord-path')
const ends=e=>[e.a,e.b]
const ids=es=>es.map(e=>e.id).sort((a,b)=>a-b)
const unique=a=>[...new Set(a)]
// A fork may have a unique continuation and a separate stem contact.
// Keep the contact available for the shaft walk.
function lane(lines,ink,g,valid){
	const es=unique(lines.flatMap(ink)),branches=new Set()
	for(const v of unique(es.flatMap(ends))){
		const near=es.filter(e=>ends(e).includes(v))
		if(near.length<=2)continue
		const routes=g.nodes[v].through.filter(pair=>pair.every(i=>near.some(e=>e.id===i)))
		if(routes.length!==1)return
		for(const e of near)if(!routes[0].includes(e.id))branches.add(e)
	}
	const track=es.filter(e=>!branches.has(e)),vs=chain(track)
	if(vs&&valid(track)&&lines.every(i=>ink(i).some(e=>track.includes(e))))return {lines,track,vs,branches:[...branches]}
}
function contacts(ctx,w,ss,lanes,lines){
	const {g,edges,rows}=ctx,{incident,ink,valid}=w
	const tracks=lanes.flatMap(t=>t.track),joins=[],gates=[]
	for(const s of ss){
		const shaft=unique(s.lineIds.flatMap(i=>edges.get(i)))
		const tips=unique(shaft.flatMap(ends)).filter(v=>g.nodes[v].x===s.freePoint[0]&&g.nodes[v].y===s.freePoint[1])
		if(tips.length!==1)return
		const [tip]=tips
		// At a common junction a separate edge may carry both lane labels.
		const shared=incident[tip].filter(e=>{
			const v=e.a+e.b-tip
			return lanes.some(t=>t.vs.includes(tip)&&t.lines.some(i=>e.lineIds.includes(i)))&&
				lanes.some(t=>!t.vs.includes(tip)&&t.vs.includes(v)&&(t.lines.some(i=>e.lineIds.includes(i))||
					lines.some(i=>ink(i).includes(e)&&t.track.some(a=>ends(a).includes(v)&&ink(i).includes(a)))))
		})
		const usable=unique([...shaft,...shared]).filter(e=>!tracks.includes(e)&&
			(shared.includes(e)||s.lineIds.some(i=>ink(i).includes(e))||ends(e).includes(tip)))
		const arcs=usable.filter(e=>!e.lineIds.some(i=>rows.has(i))||!usable.some(t=>!t.lineIds.some(i=>rows.has(i))&&ends(t).every(v=>ends(e).includes(v))))
			.map(e=>({ends:ends(e),e}))
		const row=[]
		for(const lane of lanes){
			const paths=lane.vs.map(v=>v===tip?{vertices:[v],route:[]}:singlePath(arcs,tip,v))
				.filter(p=>p&&!p.vertices.slice(0,-1).some(v=>lane.vs.includes(v)))
			if(paths.length>1)return
			row.push(paths[0]?.vertices.at(-1))
			if(paths.length)joins.push(...paths[0].route.map(t=>t.e))
		}
		gates.push(row)
	}
	const members=lanes.map(({vs},j)=>{
		const order=gates.map((a,i)=>a[j]===undefined?null:{i,k:vs.indexOf(a[j])}).filter(Boolean)
		if(order.length<2)return
		if(order[0].k!==0)order.reverse()
		if(order[0].k!==0||order.at(-1).k!==vs.length-1)return
		if(order.some(({i,k},n)=>n&&(Math.abs(i-order[n-1].i)!==1||k<=order[n-1].k)))return
		return order.map(t=>t.i).sort((a,b)=>a-b).map(i=>ss[i].id)
	})
	if(members.some(a=>!a)||members.filter(a=>a.length===ss.length).length!==2)return
	if(lanes.some(l=>l.branches.some(e=>!joins.includes(e)))||!valid([...tracks,...joins]))return
	return {members,gates,joins:unique(joins)}
}
function nested(ctx,im){
	const {r,rows}=ctx,w=evidence(ctx,im),{ink,valid}=w
	const claimed=new Set(r.symbols.flatMap(s=>s.edges||[]))
	const used=new Set([...r.stems,...r.barlines].flatMap(t=>t.lineIds))
	const U=s=>s.freePoint[0]*r.frame.d[0]+s.freePoint[1]*r.frame.d[1]
	const options=[]
	for(const b of r.beams){
		if(b.lineIds.length<3||r.signals.some(t=>t.beamId===b.id||t.beams?.includes(b.id)))continue
		const ss=b.stems.map(i=>r.stems.find(s=>s.id===i))
		if(ss.some(s=>!s.freePoint||s.staff!==ss[0].staff||s.heads.length!==1||s.beams.length!==1||s.beams[0]!==b.id))continue
		if(!r.beamGroups.some(a=>a.length===ss.length&&ss.every(s=>a.includes(s.id))))continue
		ss.sort((a,b)=>U(a)-U(b))
		if(ss.some((s,j)=>j&&U(s)===U(ss[j-1])))continue
		const lines=b.lineIds.filter(i=>!used.has(i)&&!rows.has(i)&&!r.beams.some(t=>t!==b&&t.lineIds.includes(i))).sort((a,b)=>a-b)
		const groups=lines.map(i=>[i])
		for(const i of lines)for(const j of lines)if(i<j&&ink(i).some(e=>ink(j).includes(e)))groups.push([i,j])
		const paths=groups.map(a=>lane(a,ink,ctx.g,valid)).filter(Boolean)
		for(const a of paths)for(const d of paths)for(const f of paths){
			if(a.lines[0]>=d.lines[0]||d.lines[0]>=f.lines[0])continue
			const lanes=[a,d,f],tracks=lanes.flatMap(t=>t.track),selected=lanes.flatMap(t=>t.lines)
			if(unique(selected).length!==selected.length||unique(tracks).length!==tracks.length)continue
			const proof=contacts(ctx,w,ss,lanes,lines)
			if(!proof)continue
			const {members,gates,joins}=proof
			const all=[...tracks,...joins]
			if(all.some(e=>claimed.has(e.id)))continue
			const shared=b.lineIds.filter(i=>!selected.includes(i)).sort((a,b)=>a-b)
			if(shared.some(i=>!used.has(i)&&(!ink(i).length||ink(i).some(e=>!all.includes(e)))))continue
			const stems=ss.map(s=>s.id),order=[0,1,2].sort((i,j)=>members[j].length-members[i].length)
			options.push({staff:ss[0].staff,beam:b.id,stems,members:order.map(i=>members[i]),lines:order.map(i=>lanes[i].lines),
				tracks:order.map(i=>ids(lanes[i].track)),bridges:ids(joins),gates:gates.map(row=>order.map(i=>row[i]??null)),shared,rowProof:[]})
		}
	}
	return options.filter(c=>!options.some(t=>t!==c&&(t.beam===c.beam||t.tracks.flat().some(i=>c.tracks.flat().includes(i)))))
}
module.exports={nested}
