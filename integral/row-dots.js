'use strict'
const {evidence}=require('./beam-lanes')
const {portSupport}=require('./ink-ports')
const ends=e=>[e.a,e.b]
function owner(g,h,s,v,byId){
	const n=g.nodes[v]
	const core=n.masses.find(i=>g.masses[i].x===h.x&&g.masses[i].y===h.y)
	if(core!=null)return {core}
	if(h.hollow){
		const faces=g.faces.filter(f=>f.runs.some(([y,a,b])=>Math.round(h.y)===y&&a<=Math.round(h.x)&&Math.round(h.x)<=b))
		if(faces.length===1&&faces[0].boundary.edges.some(i=>ends(byId.get(i)).includes(v)))return {face:faces[0].id}
	}
	if(s.headPoint&&n.x===s.headPoint[0]&&n.y===s.headPoint[1]&&n.masses.length===1)return {junction:v}
}
// A staff edge links a head site to an intervening mass and continues
// on the same row. The row stays in the graph and has no exclusive owner.
function rowDots(ctx,im){
	const {g,r,rows}=ctx,{byId,incident,valid,ink}=evidence(ctx,im)
	const support=portSupport(g,im)
	const dot=(p,v)=>p.x*v[0]+p.y*v[1]
	const U=p=>dot(p,r.frame.d)
	const labels=e=>e.lineIds.filter(i=>rows.has(i)&&ink(i).includes(e)).map(i=>rows.get(i))
	const out=[]
	for(const m of g.masses){
		if(m.holes||!m.nodes.length)continue
		const es=[...new Set(m.nodes.flatMap(v=>incident[v]))]
		if(es.length!==2||!es.every(e=>valid([e])))continue
		const levels=[...new Set(es.flatMap(labels))]
		if(levels.length!==1||!es.every(e=>labels(e).length)||!support(m))continue
		const [staff,row]=levels[0].split('/').map(Number)
		const st=r.staves.find(s=>s.id===staff)
		const adjacent=p=>{
			const band=st.rows.filter(l=>dot(p,r.frame.n)>l.a+l.b*U(p)).length
			return band===row||band===row+1
		}
		if(!adjacent(m))continue
		const ports=es.map(e=>ends(e).filter(v=>!m.nodes.includes(v)))
		if(ports.some(a=>a.length!==1))continue
		const [v,w]=ports.flat().sort((i,j)=>U(g.nodes[i])-U(g.nodes[j]))
		if(!(U(g.nodes[v])<U(m)&&U(m)<U(g.nodes[w])))continue
		const hs=r.heads.filter(h=>h.staff===staff&&U(h)<U(m)).sort((a,b)=>U(b)-U(a))
		const [h,next]=hs
		if(!h||next&&U(h)===U(next)||!adjacent(h)||U(h)>=U(g.nodes[v])||h.stems.length!==1)continue
		const s=r.stems.find(s=>s.id===h.stems[0])
		if(!s||s.staff!==staff||!s.heads.includes(h.id))continue
		const site=owner(g,h,s,v,byId)
		if(!site||r.barlines.some(b=>b.staves.includes(staff)&&b.U>=U(h)&&b.U<=U(m)))continue
		const u=r.unexplained.find(t=>t.kind==='masă'&&t.id===m.id)
		if(!u||['heads','stems','beams','barlines'].some(k=>u.touches[k].length))continue
		if(r.heads.some(q=>q.x===m.x&&q.y===m.y)||r.symbols.some(t=>t.masses?.includes(m.id)))continue
		if(r.signals.some(t=>t.items?.some(i=>i.kind==='masă'&&i.id===m.id)||
			t.kind==='punct-ambiguu'&&(t.heads?.includes(h.id)||t.stems?.includes(s.id))))continue
		out.push({head:h.id,stem:s.id,staff,masses:[m.id],left:U(h),row,site,ports:[v,w],edges:es.map(e=>e.id).sort((a,b)=>a-b)})
	}
	return out.filter(t=>!out.some(q=>q!==t&&q.stem===t.stem)).sort((a,b)=>a.head-b.head)
}
module.exports={rowDots}
