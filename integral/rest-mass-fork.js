'use strict'
const {evidence}=require('./beam-lanes')
const {singlePath}=require('./chord-path')
const ends=e=>[e.a,e.b]
const unique=a=>[...new Set(a)]
const ids=a=>unique(a.map(e=>e.id)).sort((a,b)=>a-b)

// Contract only the central mass for incidence. Its raster and every
// sampled staff continuation remain necessary witnesses.
function massForks(ctx,im,trace=null,inner=false){
	const {g,r,rows,isolated}=ctx
	const {incident,ink,valid}=evidence(ctx,im)
	const U=p=>p.x*r.frame.d[0]+p.y*r.frame.d[1]
	const V=p=>p.x*r.frame.n[0]+p.y*r.frame.n[1]
	const at=(i,p)=>g.nodes[i].x===p[0]&&g.nodes[i].y===p[1]
	const owned=new Set(r.symbols.flatMap(t=>t.edges||[]))
	const used=new Set(r.symbols.flatMap(t=>t.masses||[]))
	for(const t of r.signals)for(const z of t.items||[])if(z.kind==='masă')used.add(z.id)
	const labels=e=>unique(e.lineIds.filter(i=>rows.has(i)&&ink(i).includes(e)).map(i=>rows.get(i)))
	const out=[]
	for(const s of isolated){
		if(s.heads.length!==1||!s.headPoint||!s.freePoint)continue
		const [head]=s.heads,h=r.heads.find(q=>q.id===head)
		if(!h||h.hollow||h.stems.length!==1||h.stems[0]!==s.id||s.staff!==h.staff)continue
		if(r.links.accidentalHead.some(q=>q.head===head)||r.links.beamStem.some(q=>q.stemId===s.id))continue
		const signals=r.signals.filter(t=>t.heads?.includes(head)||t.stems?.includes(s.id)||t.near?.includes(s.id))
		if(inner){
			if(signals.length>1||signals.some(t=>t.kind!=='punct-ambiguu'||t.dots!==1||t.items?.length!==1||t.items[0].kind!=='masă'||t.heads?.length!==1||t.heads[0]!==head||t.stems?.length!==1||t.stems[0]!==s.id))continue
		}else if(signals.length>1||signals.some(t=>!['portativ-ambiguu','grindă-ambiguă'].includes(t.kind)||t.heads?.some(i=>i!==head)||t.near?.length))continue
		const shaft=unique(s.lineIds.flatMap(ink))
		// An end segment may be labelled by the carrier but have no
		// primitive samples. Only admit that segment at an actual endpoint.
		if(inner)for(const e of unique(s.lineIds.flatMap(i=>ctx.edges.get(i)||[]))){
			if(!shaft.includes(e)&&!labels(e).length&&ends(e).some(v=>at(v,s.headPoint)||at(v,s.freePoint)))shaft.push(e)
		}
		const vertices=unique(shaft.flatMap(ends))
		const roots=vertices.filter(i=>at(i,s.headPoint)),tips=vertices.filter(i=>at(i,s.freePoint))
		if(roots.length!==1||tips.length!==1)continue
		const [fork]=roots,[tip]=tips
		const path=singlePath(shaft.map(e=>({ends:ends(e),e})),fork,tip)
		if(!path||path.vertices.slice(1).some(i=>g.nodes[i].masses.length))continue
		const tail=path.route.map(t=>t.e)
		if(inner&&!tail.some(e=>s.lineIds.some(i=>ink(i).includes(e))))continue
		const masses=g.nodes[fork].masses.filter(i=>g.masses[i].runs.some(([y,a,b])=>Math.round(h.y)===y&&a<=Math.round(h.x)&&Math.round(h.x)<=b))
		if(masses.length!==1||used.has(masses[0]))continue
		const m=g.masses[masses[0]],inside=i=>m.nodes.includes(i)
		if(!(V(m)<V(g.nodes[fork])&&V(g.nodes[fork])<V(g.nodes[tip])))continue
		const near=unique(m.nodes.flatMap(v=>incident[v])).filter(e=>!tail.includes(e))
		const arms=near.filter(e=>!labels(e).length&&ends(e).some(i=>!inside(i)))
		if(trace){
			const proof=trace({ctx,incident,ink,valid,U,V,s,m,inside,fork,tip,arms,near,tail,path,labels,owned})
			if(proof)out.push({stem:s.id,heads:[head],staff:s.staff,proof})
			continue
		}
		if(arms.length!==2)continue
		const leaves=arms.map(e=>ends(e).find(i=>!inside(i)))
		if(leaves.some(i=>g.nodes[i].masses.length||incident[i].length!==1||V(g.nodes[i])>=V(m)))continue
		if(!leaves.some(i=>U(g.nodes[i])<U(m))||!leaves.some(i=>U(g.nodes[i])>U(m)))continue
		const support=unique([...near.filter(e=>!arms.includes(e)),...path.vertices.slice(1).flatMap(v=>incident[v]).filter(e=>!tail.includes(e))])
		if(!support.length||support.some(e=>labels(e).length!==1))continue
		const levels=unique(support.map(e=>labels(e)[0])).sort()
		const staffs=unique(levels.map(l=>Number(l.split('/')[0])))
		if(staffs.length!==1||!([s.staff,...signals.flatMap(t=>t.staves||[])].includes(staffs[0])))continue
		const core=i=>inside(i)||path.vertices.includes(i)
		if(levels.some(l=>{
			const sides=support.filter(e=>labels(e)[0]===l&&ends(e).some(i=>!core(i)))
			const reach=sides.map(e=>U(g.nodes[ends(e).find(i=>!core(i))])-U(g.nodes[ends(e).find(core)]))
			return sides.length!==2||!reach.some(d=>d<0)||!reach.some(d=>d>0)
		}))continue
		const body=[...tail,...arms]
		const runs=m.runs.map(([y,x,z])=>({a:fork,b:fork,points:[[x,y],[z,y]]}))
		const internal=support.filter(e=>ends(e).every(inside))
		if([...body,...internal].some(e=>owned.has(e.id))||!valid([...body,...runs,...internal])||!valid([...body,...runs,...support]))continue
		out.push({stem:s.id,heads:[head],staff:staffs[0],proof:{fork,tip,edges:ids(body),support:ids(support),masses:[m.id],levels}})
	}
	return out.filter(c=>!out.some(t=>t!==c&&(r.signals.some(q=>q.stems?.includes(t.stem)&&q.stems.includes(c.stem))||t.proof.masses[0]===c.proof.masses[0]||t.proof.edges.some(i=>c.proof.edges.includes(i))))).sort((a,b)=>a.stem-b.stem)
}
module.exports={massForks}
