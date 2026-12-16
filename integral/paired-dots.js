'use strict'
const {isolated}=require('./chord-dots')
const {detachedRings}=require('./detached-ring')
const ends=e=>[e.a,e.b]
function partner({ctx,im,staff,hs,bars,left,right,band,U,V,f,root,tip,incident,byId,valid,ink,occupied}){
	const {g,r,rows}=ctx
	const peers=hs.filter(h=>left<U(h)&&U(h)<right)
	if(peers.length!==1)return
	const [h]=peers
	if(!h.hollow||h.stems.length!==1||band(h)===band(f))return
	const s=ctx.isolated.find(q=>q.id===h.stems[0]&&q.heads.length===1)
	if(!s?.headPoint||!s.freePoint)return
	const point=([x,y])=>({x,y})
	const a=point(s.headPoint),b=point(s.freePoint)
	if((V(a)-V(b))*(V(g.nodes[root])-V(g.nodes[tip]))<=0)return
	if((U(a)-U(h))*(U(g.nodes[root])-U(f))<=0)return
	const faces=g.faces.filter(q=>q.runs.some(([y,l,z])=>Math.round(h.y)===y&&l<=Math.round(h.x)&&Math.round(h.x)<=z))
	if(faces.length!==1||faces[0]===f)return
	const rim=faces[0].boundary.edges.map(i=>byId.get(i))
	const sites=new Set(rim.flatMap(ends))
	const stop=Math.min(...bars.filter(t=>t.U>right).map(t=>t.U))
	if(!Number.isFinite(stop)||hs.some(q=>q!==h&&U(q)>=left&&U(q)<=stop))return
	if(r.signals.some(t=>t.kind==='punct-ambiguu'&&(t.heads?.includes(h.id)||t.stems?.includes(s.id))))return
	const used=new Set([...r.signals.flatMap(t=>(t.items||[]).filter(z=>z.kind==='masă').map(z=>z.id)),...r.symbols.flatMap(t=>t.masses||[])])
	const masses=r.unexplained.filter(u=>u.kind==='masă'&&u.staves.includes(staff)&&!used.has(u.id)&&!u.touches.heads.length&&!u.touches.stems.length&&!u.touches.beams.length&&!u.touches.barlines.length).map(u=>g.masses[u.id]).filter(m=>U(m)>Math.max(right,U(a))&&U(m)<stop)
	const single=masses.filter(m=>band(m)===band(f)&&isolated(m,im))
	if(single.length!==1)return
	const linked=[]
	for(const m of masses){
		if(m.holes||m===single[0]||(V(m)-V(single[0]))*(V(h)-V(f))<=0)continue
		const edges=[...new Set(m.nodes.flatMap(i=>incident[i]))]
		if(edges.length!==2||edges.some(e=>occupied.has(e.id)))continue
		const labels=e=>e.lineIds.filter(i=>rows.get(i)?.startsWith(staff+'/')&&ink(i).includes(e)).map(i=>rows.get(i))
		const levels=[...new Set(labels(edges[0]).filter(l=>labels(edges[1]).includes(l)))]
		if(levels.length!==1||!edges.some(e=>ends(e).some(i=>sites.has(i))))continue
		const row=Number(levels[0].split('/')[1])
		if(![row,row+1].includes(band(m))||![row,row+1].includes(band(h)))continue
		const runs=m.runs.map(([y,x,z])=>({a:edges[0].a,b:edges[0].b,points:[[x,y],[z,y]]}))
		if(!valid([...runs,...edges]))continue
		linked.push({mass:m.id,edges:edges.map(e=>e.id).sort((a,b)=>a-b)})
	}
	if(linked.length!==1)return
	return {head:h.id,stem:s.id,single:single[0].id,...linked[0]}
}
function pairedDots(ctx,im){
	const options=detachedRings(ctx,im,partner)
	return options.filter(c=>!options.some(t=>t!==c&&['head','single','mass'].some(k=>t.proof.peer[k]===c.proof.peer[k])))
}
module.exports={pairedDots}
