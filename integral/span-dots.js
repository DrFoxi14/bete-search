'use strict'
const {isolated}=require('./chord-dots')
const {portSupport}=require('./ink-ports')
const {evidence}=require('./beam-lanes')
const {continuous}=require('./beam-sets')
const {sampled}=require('./anchor-cycle')
const {pixels}=require('./gap-mass')

// A pair of singly owned notes shares a beam, with a hook at the
// second stem. Look for independent ink, never infer a dot from counts.
function spans(ctx,im){
	const {g,r,rows}=ctx,{incident,ink}=evidence(ctx,im)
	const U=p=>p.x*r.frame.d[0]+p.y*r.frame.d[1]
	const V=p=>p.x*r.frame.n[0]+p.y*r.frame.n[1]
	const band=(p,lines)=>lines.filter(l=>V(p)>l.a+l.b*U(p)).length
	const all=r.staves.flatMap(t=>t.rows)
	let supported
	const route=(v,stem,excluded)=>{
		const path=[],seen=new Set()
		while(!seen.has(v)){
			seen.add(v)
			const arms=incident[v].filter(e=>!excluded.includes(e)&&!path.includes(e)&&e.lineIds.some(l=>stem.lineIds.includes(l)))
			const direct=arms.filter(e=>stem.lineIds.some(l=>ink(l).includes(e)))
			if(direct.length===1)return [...path,direct[0]]
			if(arms.length!==1)return null
			const [e]=arms
			path.push(e)
			v=e.a===v?e.b:e.a
		}
		return null
	}
	const out=[]
	for(const group of r.beamGroups){
		if(group.length!==2)continue
		const ss=group.map(i=>r.stems.find(s=>s.id===i))
		if(ss.some(s=>!s||s.heads.length!==1||s.beams.length!==s.beamCount||s.alternatives?.some(a=>a.beamCount!=null)))continue
		const hs=ss.map(s=>r.heads.find(h=>h.id===s.heads[0]))
		if(hs.some((h,i)=>!h||h.staff!==ss[i].staff||h.stems.length!==1||h.stems[0]!==ss[i].id||
			!r.links.headStem.some(q=>q.headId===h.id&&q.stemId===ss[i].id)))continue
		const [a,b]=hs.sort((h,k)=>U(h)-U(k))
		const [s,t]=hs.map(h=>ss.find(v=>v.id===h.stems[0]))
		if(a.staff!==b.staff||s.beams.length!==1||t.beams.length!==2||!t.beams.includes(s.beams[0]))continue
		const [beam]=s.beams,hook=t.beams.find(i=>i!==beam)
		const linked=(id,vs)=>r.beams.some(q=>q.id===id&&q.stems.length===vs.length&&vs.every(v=>q.stems.includes(v.id)&&
			r.links.beamStem.some(l=>l.beamId===id&&l.stemId===v.id)))
		if(!linked(beam,ss)||!linked(hook,[t]))continue
		const between=p=>U(a)<U(p)&&U(p)<U(b)
		const others=r.heads.filter(h=>h!==a&&h!==b&&U(a)<=U(h)&&U(h)<=U(b))
		if(r.barlines.some(q=>q.staves.includes(a.staff)&&q.U>=U(a)&&q.U<=U(b)))continue
		if(r.signals.some(q=>q.kind==='punct-ambiguu'&&(q.heads?.includes(a.id)||q.stems?.includes(s.id))))continue
		const staff=r.staves.find(q=>q.id===a.staff)
		const options=[]
		for(const m of g.masses.filter(between)){
			const u=r.unexplained.find(q=>q.kind==='masă'&&q.id===m.id)
			if(!u||u.class||m.holes||['heads','stems','beams','barlines'].some(k=>u.touches[k].length))continue
			if(r.symbols.some(q=>q.masses?.includes(m.id))||r.signals.some(q=>q.items?.some(i=>i.kind==='masă'&&i.id===m.id)))continue
			const pts=pixels(m).map(([x,y])=>({x,y}))
			if(!pts.every(between))continue
			const proof={head:a.id,stem:s.id,next:b.id,nextStem:t.id,beam,hook,masses:[m.id]}
			if(!m.nodes.length){
				const space=band(a,all),side=band(a,staff.rows)
				if(side&&side!==staff.rows.length)continue
				const inside=p=>between(p)&&band(p,all)===space
				if(others.some(h=>band(h,all)===space)||band(b,all)!==space||!pts.every(inside)||!isolated(m,im))continue
				if(g.nodes.some(n=>!n.degree&&!n.masses.length&&inside(n))||g.masses.some(k=>k!==m&&inside(k)&&isolated(k,im)))continue
				options.push(proof)
				continue
			}
			const es=[...new Set(m.nodes.flatMap(v=>incident[v]))]
			if(es.length!==2||es.some(e=>!continuous([sampled(e)],g.nodes,im)))continue
			const lines=es[0].lineIds.filter(i=>rows.has(i)&&rows.get(i).startsWith(a.staff+'/')&&es.every(e=>ink(i).includes(e)))
			if(lines.length!==1)continue
			const ports=es.flatMap(e=>[e.a,e.b].filter(v=>!m.nodes.includes(v))).sort((i,j)=>U(g.nodes[i])-U(g.nodes[j]))
			if(ports.length!==2||!(U(g.nodes[ports[0]])<U(m)&&U(m)<U(g.nodes[ports[1]])))continue
			const paths=[s,t].map((v,i)=>route(ports[i],v,es))
			if(paths.some(path=>!path||!continuous(path.map(sampled),g.nodes,im))||paths[0].some(e=>paths[1].includes(e)))continue
			const row=Number(rows.get(lines[0]).split('/')[1])
			const adjacent=p=>[row,row+1].includes(band(p,staff.rows))
			if(others.some(h=>h.staff===a.staff&&adjacent(h))||![a,b,m].every(adjacent))continue
			supported??=portSupport(g,im)
			if(supported(m))options.push({...proof,ports,row,paths:paths.map(path=>path.map(e=>e.id)),edges:es.map(e=>e.id).sort((a,b)=>a-b)})
		}
		if(options.length===1)out.push(options[0])
	}
	return out.filter(p=>!out.some(q=>q!==p&&q.masses[0]===p.masses[0])).sort((a,b)=>a.head-b.head)
}
module.exports={spans}
