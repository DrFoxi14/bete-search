'use strict'
const {continuous}=require('./beam-sets')
const {evidence}=require('./beam-lanes')
const {singlePath}=require('./chord-path')
const ends=e=>[e.a,e.b]
const unique=a=>[...new Set(a)]
const ids=a=>unique(a.map(t=>t.id)).sort((a,b)=>a-b)
// Search only the ink between the two contacts. A staff detour outside
// their interval must not make a broken central body look connected.
function bridge(a,b,U,V,im){
	const {width:w,height,v}=im
	const key=([x,y])=>Math.round(x)+w*Math.round(y)
	const lo=key(a),hi=key(b)
	if(!v[lo]||!v[hi])return
	const seen=new Set([lo]),samples=[]
	for(const k of seen){
		const x=k%w,y=Math.floor(k/w)
		samples.push([x,y])
		for(const dx of [-1,0,1])for(const dy of [-1,0,1]){
			const i=x+dx,j=y+dy,l=i+w*j,p=[i,j]
			if(i<0||i>=w||j<0||j>=height||seen.has(l)||!v[l])continue
			if(l===hi||(U(a)<=U(p)&&U(p)<=U(b)&&V(a)<=V(p)&&V(p)<=V(b)))seen.add(l)
		}
	}
	if(seen.has(hi))return samples
}
function naturals(ctx,im){
	const {r,g,isolated}=ctx
	const {ink,valid,byId}=evidence(ctx,im)
	const U=p=>p[0]*r.frame.d[0]+p[1]*r.frame.d[1]
	const V=p=>p[0]*r.frame.n[0]+p[1]*r.frame.n[1]
	const xy=p=>[p.x,p.y]
	const claimed=new Set(r.symbols.flatMap(t=>t.edges||[]))
	const occupied=new Set(r.symbols.flatMap(t=>t.masses||[]))
	const out=[]
	function arm(s){
		const es=unique(s.lineIds.flatMap(ink)),vs=unique(es.flatMap(ends))
		const site=p=>vs.filter(i=>g.nodes[i].x===p[0]&&g.nodes[i].y===p[1])
		const roots=site(s.headPoint),tips=site(s.freePoint)
		if(roots.length!==1||tips.length!==1)return
		return singlePath(es.map(e=>({ends:ends(e),e})),roots[0],tips[0])?.route.map(t=>t.e)
	}
	for(const h of r.heads){
		if(h.stems.length!==2||r.links.accidentalHead.some(t=>t.head===h.id))continue
		const owns=i=>h.stems.includes(i)
		const ss=isolated.filter(s=>owns(s.id)&&s.staff===h.staff&&s.heads.length===1&&s.heads[0]===h.id&&s.headPoint&&s.freePoint)
		if(ss.length!==2||r.links.beamStem.some(t=>owns(t.stemId)))continue
		const [upper,lower]=ss.sort((a,b)=>V(a.headPoint)-V(b.headPoint))
		const a=upper.headPoint,b=lower.headPoint,p=xy(h)
		if(!(V(upper.freePoint)<V(a)&&V(a)<V(p)&&V(p)<V(b)&&V(b)<V(lower.freePoint)&&U(a)<U(p)&&U(p)<U(b)))continue
		const signals=r.signals.filter(t=>t.heads?.includes(h.id)||t.stems?.some(owns))
		if(signals.some(t=>!['umplere-ambiguă','grindă-ambiguă'].includes(t.kind)||t.heads?.some(i=>i!==h.id)||t.stems?.some(i=>!owns(i))||t.beams?.length))continue
		const first=arm(upper),last=arm(lower)
		if(!first?.length||!last?.length||first.some(e=>last.includes(e)))continue
		const body=[...first,...last]
		if(body.some(e=>claimed.has(e.id)))continue
		const center=bridge(a,b,U,V,im)
		if(!center)continue
		const masses=g.masses.filter(m=>m.runs.some(([y,l,z])=>Math.round(h.y)===y&&l<=Math.round(h.x)&&Math.round(h.x)<=z))
		if(masses.length>1||masses.some(m=>occupied.has(m.id)))continue
		const pixels=masses.flatMap(m=>m.runs.flatMap(([y,x,z])=>Array.from({length:z-x+1},(_,i)=>[x+i,y])))
		const core={a:first[0].a,b:last[0].a,points:[...center,...pixels]}
		if(!valid(first)||!valid(last)||!continuous([...body,core],g.nodes,im))continue
		const H=r.heads.filter(q=>q.staff===h.staff&&q!==h).sort((x,y)=>U(xy(x))-U(xy(y)))
		const next=H.find(q=>U(xy(q))>U(b))
		const chord=next&&H.filter(q=>q.stems.some(i=>next.stems.includes(i)))
		const targets=chord?.filter(q=>V(a)<V(xy(q))&&V(xy(q))<V(b))
		let target=null
		if(next?.stems.length===1&&targets.length===1){
			const right=Math.max(...chord.map(q=>U(xy(q))))
			const between=q=>U(a)<=U(q)&&U(q)<=right
			const other=H.some(q=>!chord.includes(q)&&between(xy(q)))
			const bar=r.barlines.some(t=>t.staves?.includes(h.staff)&&U(a)<=t.U&&t.U<=right)
			const symbol=r.symbols.some(t=>t.staff===h.staff&&((t.edges||[]).some(i=>ends(byId.get(i)).some(v=>between(xy(g.nodes[v]))))||(t.masses||[]).some(i=>between(xy(g.masses[i])))))
			if(!other&&!bar&&!symbol&&!r.links.accidentalHead.some(t=>t.head===targets[0].id))target=targets[0].id
		}
		out.push({heads:[h.id],stems:ids(ss),staff:h.staff,target,proof:{edges:ids(body),masses:ids(masses),upper:upper.id,lower:lower.id,corePixels:center.length}})
	}
	return out.filter(c=>!out.some(t=>t!==c&&(t.proof.edges.some(i=>c.proof.edges.includes(i))||t.proof.masses.some(i=>c.proof.masses.includes(i))||c.target!=null&&(t.target===c.target||t.heads.includes(c.target))))).sort((a,b)=>a.heads[0]-b.heads[0])
}
module.exports={naturals}
