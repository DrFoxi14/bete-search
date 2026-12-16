'use strict'
const {evidence}=require('./beam-lanes')
const {singlePath}=require('./chord-path')
const ends=e=>[e.a,e.b]
const unique=a=>[...new Set(a)]
const ids=es=>es.map(e=>e.id).sort((a,b)=>a-b)
function hooks(ctx,im){
	const {g,r,rows,isolated,free}=ctx
	const {incident,ink,valid}=evidence(ctx,im)
	const U=p=>p.x*r.frame.d[0]+p.y*r.frame.d[1]
	const V=p=>p.x*r.frame.n[0]+p.y*r.frame.n[1]
	const node=i=>g.nodes[i]
	const at=(v,p)=>node(v).x===p[0]&&node(v).y===p[1]
	const options=[]
	const occupied=new Set(r.symbols.flatMap(t=>t.edges||[]))
	const items=r.signals.flatMap(t=>t.items||[])
	const usedMass=new Set([...r.symbols.flatMap(t=>t.masses||[]),...items.filter(t=>t.kind==='masă').map(t=>t.id)])
	for(const t of r.unexplained)if(t.kind==='trăsătură'&&items.some(a=>a.kind===t.kind&&a.id===t.id))
		for(const id of t.edges||[])occupied.add(id)
	for(const s of isolated){
		if(s.heads.length!==1||!s.headPoint||!s.freePoint)continue
		const [head]=s.heads,h=r.heads.find(h=>h.id===head)
		if(h?.stems.length!==1||h.stems[0]!==s.id||h.staff!==s.staff)continue
		if(r.links.accidentalHead.some(t=>t.head===head)||r.links.beamStem.some(t=>t.stemId===s.id))continue
		if(r.signals.some(t=>t.heads?.includes(head)||t.stems?.includes(s.id)))continue
		const shaft=unique(s.lineIds.flatMap(ink))
		const sites=unique(shaft.flatMap(ends))
		const starts=sites.filter(i=>at(i,s.headPoint)),tips=sites.filter(i=>at(i,s.freePoint))
		if(starts.length!==1||tips.length!==1)continue
		const [start]=starts,[tip]=tips
		const masses=node(start).masses.filter(i=>g.masses[i].runs.some(([y,a,b])=>Math.round(h.y)===y&&a<=Math.round(h.x)&&Math.round(h.x)<=b))
		if(masses.length!==1||usedMass.has(masses[0]))continue
		const m=g.masses[masses[0]],inside=i=>m.nodes.includes(i)
		const external=unique(m.nodes.flatMap(i=>incident[i])).filter(e=>inside(e.a)!==inside(e.b))
		const lane=e=>e.lineIds.some(i=>rows.get(i)?.startsWith(s.staff+'/'))
		// A staff label alone is not ink evidence for ownership.
		const rowInk=e=>e.lineIds.some(i=>rows.has(i)&&ink(i).includes(e))
		const arms=external.filter(e=>!shaft.includes(e)&&!rowInk(e))
		const returns=arms.filter(e=>e.lineIds.some(i=>free(i)&&ink(i).includes(e)))
		if(returns.length!==1)continue
		const [arm]=returns,root=ends(arm).find(inside),end=ends(arm).find(i=>!inside(i))
		const carriers=arm.lineIds.filter(i=>free(i)&&ink(i).includes(arm))
		const joint=incident[root].filter(e=>e!==arm&&ends(e).every(inside)&&carriers.some(i=>ink(i).includes(e)))
		if(joint.length>1||joint.some(e=>occupied.has(e.id)))continue
		if(inside(tip)||node(end).masses.length||node(tip).masses.length)continue
		if(!(U(node(end))<U(node(root))&&V(node(end))<V(node(root))&&V(node(root))<V(node(start))&&V(node(start))<V(node(tip))))continue
		// Follow only the route between the actual endpoints. Extra
		// labels on a staff crossing cannot extend the tail sideways.
		const path=singlePath(shaft.map(e=>({ends:ends(e),e})),start,tip)
		if(!path||path.vertices.includes(end))continue
		const tail=path.route.map(t=>t.e)
		if(tail.some(e=>occupied.has(e.id))||occupied.has(arm.id))continue
		if(arms.some(e=>e!==arm&&!lane(e)&&e.lineIds.length))continue
		if(incident[end].some(e=>e!==arm&&!lane(e)))continue
		if(path.vertices.slice(1).some(i=>node(i).masses.length||incident[i].some(e=>!tail.includes(e)&&!lane(e))))continue
		// Keep both continuations of a staff row as positive evidence.
		const crossings=[]
		for(const v of path.vertices){
			const sides=incident[v].filter(e=>!tail.includes(e)&&lane(e))
			if(sides.length!==2)continue
			const labels=sides.map(e=>e.lineIds.map(i=>rows.get(i)).filter(t=>t?.startsWith(s.staff+'/')))
			const common=unique(labels[0].filter(l=>labels[1].includes(l)))
			if(common.length!==1||!valid(sides))continue
			crossings.push({v,row:common[0],edges:ids(sides)})
		}
		const interior=crossings.some(c=>c.v!==start&&c.v!==tip)
		if(!interior&&new Set(crossings.map(c=>c.row)).size<2)continue
		const runs=m.runs.map(([y,x,z])=>({a:root,b:start,points:[[x,y],[z,y]]}))
		if(!valid(tail)||!valid([arm,...joint])||!valid([...tail,arm,...joint,...runs]))continue
		options.push({head,stems:[s.id],retained:[],staff:s.staff,proof:{kind:'return-hook',mass:m.id,arm:arm.id,joint:ids(joint),shaft:ids(tail),root,start,end,tip,crossings}})
	}
	const owned=t=>[t.proof.arm,...t.proof.joint,...t.proof.shaft]
	return options.filter(c=>!options.some(t=>t!==c&&(t.proof.mass===c.proof.mass||owned(t).some(i=>owned(c).includes(i)))))
}
module.exports={hooks}
