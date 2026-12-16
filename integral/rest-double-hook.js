'use strict'
const {evidence}=require('./beam-lanes')
const unique=a=>[...new Set(a)]
const ids=a=>unique(a.map(t=>t.id)).sort((a,b)=>a-b)
const ends=e=>[e.a,e.b]
function encloses(points,{x,y}){
	let inside=false
	let [u,v]=points.at(-1)
	for(const [a,b] of points){
		if((v>y)!==(b>y)&&x<u+(a-u)*(y-v)/(b-v))inside=!inside
		u=a
		v=b
	}
	return inside
}
function doubleHooks(ctx,im){
	const {g,r,rows,isolated}=ctx
	const {incident,ink,valid}=evidence(ctx,im)
	const V=p=>p.x*r.frame.n[0]+p.y*r.frame.n[1]
	const node=i=>g.nodes[i]
	const occupied=new Set(r.symbols.flatMap(t=>t.edges||[]))
	const used=new Set(r.symbols.flatMap(t=>t.masses||[]))
	const out=[]
	for(const s of isolated){
		const heads=s.heads,has=i=>heads.includes(i)
		const hs=r.heads.filter(h=>has(h.id))
		if(hs.length!==heads.length||hs.some(h=>h.staff!==s.staff||h.stems.length!==1||h.stems[0]!==s.id))continue
		const lobes=hs.filter(h=>!h.hollow).sort((a,b)=>V(a)-V(b))
		if(lobes.length!==2||V(lobes[0])===V(lobes[1]))continue
		if(r.links.accidentalHead.some(t=>has(t.head))||r.links.beamStem.some(t=>t.stemId===s.id))continue
		const signals=r.signals.filter(t=>t.heads?.some(has)||t.stems?.includes(s.id))
		if(signals.some(t=>!['umplere-ambiguă','cap-sau-acord'].includes(t.kind)||t.heads?.some(i=>!has(i))||t.stems?.some(i=>i!==s.id)))continue
		const matches=lobes.map(h=>g.masses.filter(m=>m.runs.some(([y,a,b])=>Math.round(h.y)===y&&a<=Math.round(h.x)&&Math.round(h.x)<=b)))
		if(matches.some(a=>a.length!==1))continue
		const masses=unique(matches.flat())
		if(masses.some(m=>used.has(m.id)))continue
		const carrier=e=>s.lineIds.some(i=>ink(i).includes(e))
		const labels=e=>e.lineIds.filter(i=>rows.get(i)?.startsWith(s.staff+'/')&&ink(i).includes(e)).map(i=>rows.get(i))
		const pair=es=>{
			if(es.length!==2)return
			const common=unique(labels(es[0]).filter(i=>labels(es[1]).includes(i)))
			if(common.length===1)return common[0]
		}
		const inside=i=>masses.some(m=>m.nodes.includes(i))
		const near=unique(masses.flatMap(m=>m.nodes.flatMap(i=>incident[i])))
		const internal=near.filter(e=>ends(e).every(inside))
		const external=near.filter(e=>!internal.includes(e))
		const outer=e=>ends(e).find(i=>!inside(i))
		const body=[],support=[],levels=[]
		let start
		if(masses.length===2){
			// A return from a staff port into the second lobe, separate from the carrier.
			if(hs.length!==lobes.length)continue
			const bridges=internal.filter(e=>carrier(e)&&masses.every(m=>ends(e).some(i=>m.nodes.includes(i))))
			const hooks=internal.filter(e=>!carrier(e)&&ends(e).every(i=>masses[1].nodes.includes(i)))
			if(bridges.length!==1||hooks.length!==1||internal.length!==2)continue
			for(const m of masses){
				const sides=external.filter(e=>ends(e).some(i=>m.nodes.includes(i))&&labels(e).length)
				levels.push(pair(sides))
				support.push(...sides)
			}
			if(!support.some(e=>ends(e).some(i=>ends(hooks[0]).includes(i))))continue
			const exit=external.filter(e=>!support.includes(e))
			if(exit.length!==1||!carrier(exit[0])||!ends(exit[0]).some(i=>masses[1].nodes.includes(i)))continue
			body.push(...internal,exit[0])
			start=outer(exit[0])
		}else{
			// Two contacts on one mass. The shaft continues past the second
			// contact even when the earlier stem interpretation stopped there.
			const loop=internal.filter(e=>e.a===e.b&&carrier(e))
			if(loop.length!==1||internal.length!==1||!lobes.every(h=>h.split))continue
			const root=loop[0].a
			const holes=hs.filter(h=>h.hollow)
			if(holes.length>1||holes.some(h=>!encloses([...loop[0].points,[node(root).x,node(root).y]],h)))continue
			const returns=external.filter(e=>incident[outer(e)].length===3&&incident[outer(e)].filter(t=>external.includes(t)).length===2)
			if(returns.length!==2||outer(returns[0])!==outer(returns[1])||!returns.some(e=>carrier(e)&&ends(e).includes(root)))continue
			const rest=external.filter(e=>!returns.includes(e))
			const entry=rest.filter(e=>carrier(e)&&ends(e).includes(root)&&incident[outer(e)].length===1)
			if(entry.length!==1||V(node(outer(entry[0])))>=V(node(root)))continue
			support.push(...rest.filter(e=>!entry.includes(e)))
			levels.push(pair(support))
			body.push(...internal,...returns,...entry)
			const joint=outer(returns[0])
			const exit=incident[joint].find(e=>!returns.includes(e))
			if(!exit||!carrier(exit)||V(node(joint))<=V(node(root)))continue
			body.push(exit)
			start=ends(exit).find(i=>i!==joint)
		}
		if(!levels.every(Boolean)||node(start).masses.length||V(node(start))<=V(lobes[1]))continue
		const rest=incident[start].filter(e=>!body.includes(e))
		const sides=rest.filter(e=>labels(e).length)
		const last=pair(sides)
		if(!last||rest.length!==3)continue
		levels.push(last)
		if(levels.some((t,i)=>i&&Number(t.split('/')[1])<=Number(levels[i-1].split('/')[1])))continue
		const tail=rest.find(e=>!sides.includes(e)),tip=ends(tail).find(i=>i!==start)
		if(!carrier(tail)||tip==null||incident[tip].length!==1||node(tip).masses.length||V(node(tip))<=V(node(start)))continue
		body.push(tail)
		support.push(...sides)
		const runs=masses.flatMap(m=>m.runs.map(([y,x,z])=>({a:start,b:tip,points:[[x,y],[z,y]]})))
		if(body.some(e=>occupied.has(e.id))||!valid([...body,...runs])||!valid([...body,...runs,...support]))continue
		out.push({stem:s.id,heads:[...heads].sort((a,b)=>a-b),staff:s.staff,proof:{masses:ids(masses),edges:ids(body),support:ids(support),levels,start,tip}})
	}
	return out.filter(c=>!out.some(t=>t!==c&&['edges','masses'].some(k=>t.proof[k].some(i=>c.proof[k].includes(i))))).sort((a,b)=>a.stem-b.stem)
}
module.exports={doubleHooks}
